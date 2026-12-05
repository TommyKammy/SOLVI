import type pg from 'pg';
import { Problems, validateAttachment, MAX_ATTACHMENT_BYTES } from '@solvi/shared';
import { TicketService } from './ticket.service.js';
import { recordAuditEvent, uuidv7 } from '../../common/audit/audit.js';
import { enqueueOutboxEvent } from '../../common/outbox/outbox.js';
import { NoopDenialRecorder, type DenialRecorder } from '../../common/audit/denial-recorder.js';
import {
  hasRole,
  requireAccess,
  type AuthzContext,
  type RoleCode,
} from '../../common/authz/authz.js';
import {
  generateDeliveryKey,
  generateQuarantineKey,
  MAX_SIGNED_PUT_TTL_SECONDS,
  MAX_SIGNED_URL_TTL_SECONDS,
  type ObjectStorage,
  type SignedUrl,
} from '@solvi/shared';
import { TICKET_READ_POLICY } from './ticket-visibility-policy.js';

/**
 * コメント・内部メモ・添付(FR-TKT-004 / FR-TKT-005)。
 *
 * このサービスの要点は2つの漏えい経路を塞ぐこと。
 *   1. 内部メモが依頼者へ渡らないこと ― 可視性はSQLの条件で表現する
 *   2. 添付が権限外・スキャン未完了のまま配布されないこと
 */

export type Visibility = 'public' | 'internal';
export type ScanStatus = 'pending' | 'clean' | 'infected' | 'failed';

export interface TicketComment {
  id: string;
  ticketId: string;
  authorId: string;
  authorIsRequester?: boolean;
  visibility: Visibility;
  body: string;
  createdAt: Date;
  citation?: {
    articleId: string;
    version: number;
    title: string | null;
    available: boolean;
  } | null;
}

export interface TicketAttachment {
  id: string;
  ticketId: string;
  visibility: Visibility;
  uploadedBy: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  scanStatus: ScanStatus;
  createdAt: Date;
}

/** 内部メモを読めるロール。ここに requester を入れてはならない。 */
const INTERNAL_VISIBLE_ROLES: readonly RoleCode[] = [
  'agent',
  'org_admin',
  'auditor',
  'platform_admin',
  'platform_auditor',
];

const citationVisibleSql = `($3::boolean OR (ka.state <> 'retired' AND pv.audience='organization' AND cv.audience='organization'))`;
const citationSelectSql = `CASE WHEN cit.comment_id IS NULL THEN NULL ELSE jsonb_build_object(
  'articleId',cit.article_id,'version',cit.article_version,
  'title',CASE WHEN ${citationVisibleSql} THEN cv.title ELSE NULL END,
  'available',COALESCE(${citationVisibleSql},false)) END AS citation`;
const citationJoinSql = `LEFT JOIN ticket_article_citation cit ON cit.comment_id=tc.id AND cit.organization_id=tc.organization_id
  LEFT JOIN knowledge_article ka ON ka.id=cit.article_id AND ka.organization_id=cit.organization_id
  LEFT JOIN knowledge_version cv ON cv.article_id=cit.article_id AND cv.organization_id=cit.organization_id AND cv.number=cit.article_version
  LEFT JOIN knowledge_version pv ON pv.article_id=ka.id AND pv.organization_id=ka.organization_id AND pv.number=ka.published_version`;

// チケット本体を読めるかの判定は `ticket-visibility-policy.ts` の共有定義を使う。
// **ここに写しを置かない。** コメント・添付はチケット本体を読めることが前提であり、
// 判定が詳細(`ticket.service.ts`)とずれると、詳細は 404 なのにコメントだけ読める
// ような経路が生まれる。

export interface AddCommentInput {
  ticketId: string;
  visibility: Visibility;
  body: string;
  citation?: { articleId: string; version: number };
  replyContext?: ReplyContext;
}

export interface ReplyContext {
  ticketVersion: string;
  latestCommentId: string | null;
}

export interface AddAttachmentInput {
  ticketId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  visibility?: Visibility;
}

export interface AttachmentUploadTicket {
  attachmentId: string;
  uploadUrl: SignedUrl;
}

export class CollaborationService {
  constructor(
    private readonly client: pg.PoolClient | pg.Client,
    private readonly storage: ObjectStorage,
    private readonly denialRecorder: DenialRecorder = new NoopDenialRecorder(),
  ) {}

  /**
   * 内部メモを読めるかどうか。
   * この判定結果をSQLの条件に落とし、取得後のフィルタにはしない。
   */
  private canSeeInternal(ctx: AuthzContext): boolean {
    return hasRole(ctx, ...INTERNAL_VISIBLE_ROLES);
  }

  /** チケット本体へのアクセス可否。ここを通らないとコメント・添付にも触れない。 */
  private async assertTicketAccess(
    ctx: AuthzContext,
    ticketId: string,
    lock: boolean | 'share' = false,
  ) {
    const { rows } = await this.client.query(
      `SELECT organization_id, requester_id, updated_at FROM ticket WHERE id = $1${lock === 'share' ? ' FOR SHARE' : lock ? ' FOR UPDATE' : ''}`,
      [ticketId],
    );
    if (rows.length === 0) throw Problems.notFound('チケット');
    requireAccess(
      ctx,
      { organizationId: rows[0]!.organization_id, ownerUserId: rows[0]!.requester_id },
      TICKET_READ_POLICY,
      'チケット',
    );
    return rows[0]!;
  }

  /** The ticket lock serializes context checks with all comment writers. */
  async assertReplyContext(ctx: AuthzContext, ticketId: string, expected?: ReplyContext) {
    const row = await this.assertTicketAccess(ctx, ticketId, true);
    if (!expected) return; // Existing non-Web callers retain their append-only behavior.
    if ((row.updated_at as Date).toISOString() !== expected.ticketVersion)
      throw Problems.stale('この問い合わせ');
    const { rows } = await this.client.query<{ id: string }>(
      `SELECT id FROM ticket_comment WHERE ticket_id=$1 AND organization_id=$2
       AND ($3::boolean OR visibility='public') ORDER BY created_at DESC,id DESC LIMIT 1`,
      [ticketId, ctx.organizationId, this.canSeeInternal(ctx)],
    );
    if ((rows[0]?.id ?? null) !== expected.latestCommentId) throw Problems.stale('やり取り');
  }

  async readConversation(ctx: AuthzContext, ticketId: string) {
    const row = await this.assertTicketAccess(ctx, ticketId, 'share');
    const items = await this.listComments(ctx, ticketId);
    return {
      items,
      replyContext: {
        ticketVersion: (row.updated_at as Date).toISOString(),
        latestCommentId: items.at(-1)?.id ?? null,
      },
    };
  }

  async addComment(ctx: AuthzContext, input: AddCommentInput): Promise<TicketComment> {
    await this.assertTicketAccess(ctx, input.ticketId, true);

    // 内部メモを書けるのは、内部メモを読めるロールに限る。
    // 依頼者が internal で書けてしまうと、本人にも見えないコメントが生まれて混乱する。
    if (input.visibility === 'internal' && !this.canSeeInternal(ctx)) {
      await this.denialRecorder.record(ctx.organizationId, {
        eventType: 'authz.access.denied',
        organizationId: ctx.organizationId,
        actorType: 'user',
        actorId: ctx.principal.userId,
        targetType: 'ticket',
        targetId: input.ticketId,
        action: 'comment.add_internal',
        outcome: 'denied',
        policyDecision: {
          rule: 'internal_note_write',
          detail: '内部メモを追加する権限がありません',
        },
      });
      throw Problems.forbidden('内部メモを追加する権限がありません');
    }

    const body = input.body.trim();
    if (body.length === 0) {
      throw Problems.validation([{ field: 'body', message: '本文を入力してください' }]);
    }

    await this.assertReplyContext(ctx, input.ticketId, input.replyContext);

    const id = uuidv7();
    if (input.citation) {
      if (!hasRole(ctx, 'agent', 'org_admin', 'platform_admin'))
        throw Problems.forbidden('記事の引用は担当者が行えます');
      const { rows: articleRows } = await this.client.query(
        `SELECT a.state,a.published_version,v.audience FROM knowledge_article a
         LEFT JOIN knowledge_version v ON v.article_id=a.id AND v.organization_id=a.organization_id AND v.number=a.published_version
         WHERE a.id=$1 AND a.organization_id=$2 FOR SHARE OF a`,
        [input.citation.articleId, ctx.organizationId],
      );
      const article = articleRows[0];
      if (!article || article.state === 'retired' || !article.published_version)
        throw Problems.notFound('公開記事');
      if (article.published_version !== input.citation.version)
        throw Problems.conflict('公開版が変わりました。記事を選び直してください');
      if (input.visibility === 'public' && article.audience !== 'organization')
        throw Problems.forbidden('担当者限定の記事は公開返信に引用できません');
    }
    await this.client.query(
      `INSERT INTO ticket_comment (id, organization_id, ticket_id, author_id, visibility, body)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [id, ctx.organizationId, input.ticketId, ctx.principal.userId, input.visibility, body],
    );
    if (input.citation) {
      await this.client.query(
        'INSERT INTO ticket_article_citation(comment_id,organization_id,article_id,article_version) VALUES($1,$2,$3,$4)',
        [id, ctx.organizationId, input.citation.articleId, input.citation.version],
      );
      await recordAuditEvent(this.client, {
        eventType: 'ticket.article.cited',
        organizationId: ctx.organizationId,
        actorType: 'user',
        actorId: ctx.principal.userId,
        targetType: 'ticket',
        targetId: input.ticketId,
        action: 'article.cite',
        outcome: 'success',
        afterState: {
          commentId: id,
          articleId: input.citation.articleId,
          articleVersion: input.citation.version,
        },
      });
    }

    // 初回応答の記録 (FR-TKT-008 の応答SLA / WP-P2-SLAUI-016)。
    //
    // `TicketService.recordFirstResponse` は「担当者の公開コメントで
    // 初めて呼ばれる」と書かれていたが、**呼ぶ側が居なかった。**
    // `first_responded_at` は永久に NULL のままで、
    // 応答SLAは全件が「未応答」として判定され続けていた。
    //
    // 数えるのは**担当側の公開コメント**だけである。
    //   * 内部メモは依頼者に届かない。応答ではない
    //   * 依頼者自身の追記は応答ではない
    if (input.visibility === 'public') {
      // **同じSQLを書き写さない。** 「何を初回応答と数えるか」は
      // `TicketService` が持つ業務の定義である。ここに書き写すと、
      // 定義が変わったときに片方だけ直る。
      const tickets = new TicketService(this.client);
      await tickets.recordFirstResponse(ctx, input.ticketId);
      await tickets.resumeAfterRequesterReply(ctx, input.ticketId);
    }

    await recordAuditEvent(this.client, {
      eventType: 'ticket.comment.added',
      organizationId: ctx.organizationId,
      actorType: 'user',
      actorId: ctx.principal.userId,
      targetType: 'ticket',
      targetId: input.ticketId,
      action: 'comment.add',
      outcome: 'success',
      // 本文は監査へ入れない(02.17 §4)。区分と長さのみ。
      afterState: { commentId: id, visibility: input.visibility, bodyLength: body.length },
    });

    // **内部メモも積む。** 積まずに済ませると、将来別の経路がイベントを
    // 拾ったときに漏れる。通知側が visibility を見て弾く。
    const { rows: ticketRows } = await this.client.query<{ number: string }>(
      'SELECT number FROM ticket WHERE id = $1',
      [input.ticketId],
    );
    await enqueueOutboxEvent(this.client, {
      eventType: 'ticket.comment.added',
      organizationId: ctx.organizationId,
      payload: {
        ticketId: input.ticketId,
        ticketNumber: ticketRows[0]?.number ?? '',
        actorId: ctx.principal.userId,
        visibility: input.visibility,
      },
    });

    return this.findComment(ctx, id);
  }

  /**
   * コメント一覧。
   *
   * **可視性はSQLの条件で絞る。** 全件取得してからフィルタする実装にすると、
   * フィルタを1箇所書き忘れた瞬間に内部メモが漏れる。
   */
  async listComments(ctx: AuthzContext, ticketId: string): Promise<TicketComment[]> {
    await this.assertTicketAccess(ctx, ticketId);

    const includeInternal = this.canSeeInternal(ctx);
    const { rows } = await this.client.query(
      `SELECT tc.*, (tc.author_id=author_ticket.requester_id) AS author_is_requester, ${citationSelectSql}
         FROM ticket_comment tc JOIN ticket author_ticket ON author_ticket.id=tc.ticket_id AND author_ticket.organization_id=tc.organization_id ${citationJoinSql}
        WHERE ticket_id = $1
          AND ($2::boolean OR visibility = 'public')
        ORDER BY tc.created_at, tc.id`,
      [ticketId, includeInternal, hasRole(ctx, 'agent', 'org_admin', 'platform_admin')],
    );
    return rows.map(toComment);
  }

  /** 単一取得。権限のない内部メモは404(存在を推測させない / NFR-SEC-006)。 */
  async findComment(ctx: AuthzContext, commentId: string): Promise<TicketComment> {
    const { rows } = await this.client.query(
      `SELECT tc.*, (tc.author_id=author_ticket.requester_id) AS author_is_requester, ${citationSelectSql} FROM ticket_comment tc JOIN ticket author_ticket ON author_ticket.id=tc.ticket_id AND author_ticket.organization_id=tc.organization_id ${citationJoinSql}
        WHERE tc.id = $1 AND ($2::boolean OR visibility = 'public')`,
      [commentId, this.canSeeInternal(ctx), hasRole(ctx, 'agent', 'org_admin', 'platform_admin')],
    );
    if (rows.length === 0) throw Problems.notFound('コメント');
    const comment = toComment(rows[0]!);
    await this.assertTicketAccess(ctx, comment.ticketId);
    return comment;
  }

  async citationContent(ctx: AuthzContext, ticketId: string, commentId: string) {
    const comment = await this.findComment(ctx, commentId);
    if (comment.ticketId !== ticketId || !comment.citation?.available)
      throw Problems.notFound('記事の引用版');
    const { rows } = await this.client.query(
      `SELECT cv.title,cv.body,cv.body_doc_v1 AS "bodyDocV1",cv.tags,cv.audience,cv.number FROM ticket_comment tc JOIN ticket author_ticket ON author_ticket.id=tc.ticket_id AND author_ticket.organization_id=tc.organization_id ${citationJoinSql} WHERE tc.id=$1 AND tc.ticket_id=$2 AND tc.organization_id=$4 AND ${citationVisibleSql}`,
      [
        commentId,
        ticketId,
        hasRole(ctx, 'agent', 'org_admin', 'platform_admin'),
        ctx.organizationId,
      ],
    );
    if (!rows[0]) throw Problems.notFound('記事の引用版');
    if (rows[0].bodyDocV1 === null) delete rows[0].bodyDocV1;
    return { articleId: comment.citation.articleId, version: comment.citation.version, ...rows[0] };
  }

  /**
   * 添付の登録。
   *
   * 順序が重要: 検証 → メタデータ作成(pending)→ アップロードURL発行。
   * 「オブジェクト保存 → メタデータ確定」の順を守るため、
   * メタデータは先に pending で作り、実体が上がってから scan へ進む。
   * 実体が上がらなければ孤児メタデータが残るが、これは棚卸しで回収できる
   * (逆順にすると参照切れ = 実体があるのに辿れない状態になり、回収が難しい)。
   */
  async createAttachment(
    ctx: AuthzContext,
    input: AddAttachmentInput,
  ): Promise<AttachmentUploadTicket> {
    await this.assertTicketAccess(ctx, input.ticketId);

    const visibility = input.visibility ?? 'public';
    if (visibility === 'internal' && !this.canSeeInternal(ctx)) {
      throw Problems.forbidden('内部添付を追加する権限がありません');
    }

    const validation = validateAttachment(input);
    if (!validation.ok) {
      throw Problems.validation([
        { field: 'file', message: validation.message ?? '添付できません' },
      ]);
    }

    const id = uuidv7();
    // 検疫鍵(クライアントが書き込める唯一の鍵)と配信鍵を分ける(ADR-0031)。
    // クライアントには検疫鍵も配信鍵も返さない — 返すのは検疫鍵への署名付きURLだけ。
    const quarantineKey = generateQuarantineKey(id);
    const deliveryKey = generateDeliveryKey(id);

    const { rows } = await this.client.query(
      `INSERT INTO ticket_attachment
         (id, organization_id, ticket_id, visibility, uploaded_by,
          file_name, content_type, size_bytes, storage_key, quarantine_key, scan_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
       RETURNING *`,
      [
        id,
        ctx.organizationId,
        input.ticketId,
        visibility,
        ctx.principal.userId,
        validation.safeFileName,
        input.contentType,
        input.sizeBytes,
        deliveryKey,
        quarantineKey,
      ],
    );

    await recordAuditEvent(this.client, {
      eventType: 'ticket.attachment.added',
      organizationId: ctx.organizationId,
      actorType: 'user',
      actorId: ctx.principal.userId,
      targetType: 'ticket',
      targetId: input.ticketId,
      action: 'attachment.create',
      outcome: 'success',
      // ファイル名は監査へ入れない(02.17 §4)。サイズと種類のみ。
      afterState: {
        attachmentId: id,
        visibility,
        contentType: input.contentType,
        sizeBytes: input.sizeBytes,
        scanStatus: 'pending',
      },
    });

    void toAttachment(rows[0]!);
    return {
      attachmentId: id,
      // 署名対象に Content-Type と Content-Length を含める。申告したサイズ・種類でしか
      // PUT できない(ADR-0031)。TTL はアップロード用の上限(300秒)に切り詰められる。
      uploadUrl: this.storage.presignPut(
        quarantineKey,
        MAX_SIGNED_PUT_TTL_SECONDS,
        input.contentType,
        input.sizeBytes,
      ),
    };
  }

  /**
   * ダウンロードURLの発行。
   *
   * ここが FR-TKT-005 の実体。scan_status が clean でなければURLを出さない。
   * 「UIに表示しない」ではなく「URLが存在しない」状態にする。
   */
  async createDownloadUrl(ctx: AuthzContext, attachmentId: string): Promise<SignedUrl> {
    const { rows } = await this.client.query(
      `SELECT * FROM ticket_attachment
        WHERE id = $1 AND ($2::boolean OR visibility = 'public')
          AND deleted_at IS NULL`,
      [attachmentId, this.canSeeInternal(ctx)],
    );
    if (rows.length === 0) throw Problems.notFound('添付ファイル');
    const attachment = toAttachment(rows[0]!);

    await this.assertTicketAccess(ctx, attachment.ticketId);

    if (attachment.scanStatus !== 'clean') {
      await this.denialRecorder.record(ctx.organizationId, {
        eventType: 'authz.access.denied',
        organizationId: ctx.organizationId,
        actorType: 'user',
        actorId: ctx.principal.userId,
        targetType: 'attachment',
        targetId: attachmentId,
        action: 'attachment.download',
        outcome: 'denied',
        policyDecision: { rule: 'scan_gate', scanStatus: attachment.scanStatus },
      });
      throw Problems.conflict(
        attachment.scanStatus === 'pending'
          ? 'ファイルの検査中です。しばらくしてからお試しください。'
          : 'このファイルは安全性が確認できないため取得できません。',
      );
    }

    // **clean だけでは足りない。** 検査したbytesが配信鍵へ昇格していることを確かめる
    // (ADR-0031 / WP-P1-SEC-037)。旧行(昇格前)はここで止まり、バックフィルで
    // ハッシュを記録するまで配信されない(fail closed)。
    if (!rows[0]!.promoted_at || !rows[0]!.checksum_sha256) {
      await this.denialRecorder.record(ctx.organizationId, {
        eventType: 'authz.access.denied',
        organizationId: ctx.organizationId,
        actorType: 'user',
        actorId: ctx.principal.userId,
        targetType: 'attachment',
        targetId: attachmentId,
        action: 'attachment.download',
        outcome: 'denied',
        policyDecision: { rule: 'attachment_integrity', promoted: Boolean(rows[0]!.promoted_at) },
      });
      throw Problems.conflict(
        'このファイルは完全性を確認できないため取得できません。管理者に連絡してください。',
      );
    }

    const url = this.storage.presignGet(
      rows[0]!.storage_key as string,
      MAX_SIGNED_URL_TTL_SECONDS,
      attachment.fileName,
    );

    await recordAuditEvent(this.client, {
      eventType: 'ticket.attachment.downloaded',
      organizationId: ctx.organizationId,
      actorType: 'user',
      actorId: ctx.principal.userId,
      targetType: 'attachment',
      targetId: attachmentId,
      action: 'attachment.download',
      outcome: 'success',
      afterState: { ticketId: attachment.ticketId, ttlSeconds: url.ttlSeconds },
    });

    return url;
  }

  async listAttachments(ctx: AuthzContext, ticketId: string): Promise<TicketAttachment[]> {
    await this.assertTicketAccess(ctx, ticketId);
    const { rows } = await this.client.query(
      `SELECT * FROM ticket_attachment
        WHERE ticket_id = $1 AND ($2::boolean OR visibility = 'public')
          AND deleted_at IS NULL
        ORDER BY created_at, id`,
      [ticketId, this.canSeeInternal(ctx)],
    );
    return rows.map(toAttachment);
  }

  /**
   * 添付の削除。
   *
   * **実体は消すが、あったことは残す。**
   *
   *   実体を残すと   → 削除したつもりで漏えいが続く
   *   記録ごと消すと → 誰が何を消したか追えず、証拠隠滅と区別できない
   *
   * 誤って他人の情報が写った画像を添付した場合、メタデータを隠すだけでは
   * 実体が残り、署名を作れる者には依然として読める。
   * **実体を消して初めて「取り消した」と言える。**
   *
   * 消せるのは「自分が添付したもの」と「担当者が組織内のもの」に限る。
   * 依頼者が担当者の添付を消せると、対応の記録を一方的に削れてしまう。
   */
  async deleteAttachment(ctx: AuthzContext, attachmentId: string, reason: string): Promise<void> {
    const trimmed = reason.trim();
    if (trimmed.length === 0) {
      // 理由の無い削除は、後から「なぜ消えたのか」が分からない。
      throw Problems.validation([{ field: 'reason', message: '削除の理由を入力してください' }]);
    }

    // **スキャナの昇格と直列化する。** スキャナは検査したbytesを配信鍵へ書いた
    // あとで DB を clean にする。ロックを取らずに実体だけ消すと、走査中の
    // スキャナが配信鍵を書き戻し、**消したはずの内容が復活する**(ADR-0031)。
    //
    // 鍵の式はスキャナ(`services/worker/src/jobs/scan/attachment-scanner.ts`)と
    // 同じでなければならない。ずれると直列化が効かない。
    // 取得はトランザクション内で行う — この呼び出し元は BEGIN/COMMIT で囲まれており、
    // 実体の削除から監査の記録までが1つの区間になる。
    await this.client.query(
      `SELECT pg_advisory_xact_lock(hashtextextended('attachment:' || $1::uuid::text, 0))`,
      [attachmentId],
    );

    const { rows } = await this.client.query(
      `SELECT * FROM ticket_attachment WHERE id = $1 AND deleted_at IS NULL`,
      [attachmentId],
    );
    if (rows.length === 0) throw Problems.notFound('添付ファイル');
    const attachment = toAttachment(rows[0]!);

    // チケットへのアクセス権が無ければ、そもそも存在を知られない。
    await this.assertTicketAccess(ctx, attachment.ticketId);

    // 内部添付は内部を見られる者だけが消せる。
    if (attachment.visibility === 'internal' && !this.canSeeInternal(ctx)) {
      throw Problems.notFound('添付ファイル');
    }

    const isOwner = attachment.uploadedBy === ctx.principal.userId;
    const isAgent = this.canSeeInternal(ctx);
    if (!isOwner && !isAgent) {
      await this.denialRecorder.record(ctx.organizationId, {
        eventType: 'authz.access.denied',
        organizationId: ctx.organizationId,
        actorType: 'user',
        actorId: ctx.principal.userId,
        targetType: 'ticket_attachment',
        targetId: attachmentId,
        action: 'delete',
        outcome: 'denied',
        policyDecision: { rule: 'attachment_delete', detail: '自分が添付したものではありません' },
      });
      throw Problems.forbidden('この添付を削除する権限がありません');
    }

    // **先に実体を消す。** メタデータを先に消すと、実体の削除に失敗したとき
    // 「消えたはずのファイルが残っている」状態になり、しかも一覧に出ないため
    // 気付けない。実体の削除が失敗すれば、ここで処理全体が止まる。
    //
    // `storageKey` は表示用の型に含めていない(実体の場所を外へ出さないため)。
    // ここでは行から直接読む。
    // **検疫鍵と配信鍵の両方を消す。** アップロード直後の実体は検疫鍵にあり、
    // 昇格後は配信鍵にある。片方だけ消すと、もう片方が孤児として残る(ADR-0031)。
    const quarantineKey = rows[0]!.quarantine_key as string | null;
    if (quarantineKey) await this.storage.deleteObject(quarantineKey);
    await this.storage.deleteObject(rows[0]!.storage_key as string);

    await this.client.query(
      `UPDATE ticket_attachment
          SET deleted_at = now(), deleted_by = $2, deletion_reason = $3
        WHERE id = $1`,
      [attachmentId, ctx.principal.userId, trimmed.slice(0, 500)],
    );

    await recordAuditEvent(this.client, {
      eventType: 'ticket.attachment.deleted',
      organizationId: ctx.organizationId,
      actorType: 'user',
      actorId: ctx.principal.userId,
      targetType: 'ticket_attachment',
      targetId: attachmentId,
      action: 'delete',
      outcome: 'success',
      // **ファイル名は残す。** 何が削除されたか分からなければ監査にならない。
      // 理由も残す — 「誤添付」と「証拠隠滅」を後から区別する材料になる。
      beforeState: { fileName: attachment.fileName, visibility: attachment.visibility },
      afterState: { deleted: true, reason: trimmed.slice(0, 500) },
    });
  }
}

function toComment(row: Record<string, unknown>): TicketComment {
  return {
    id: row.id as string,
    ticketId: row.ticket_id as string,
    authorId: row.author_id as string,
    authorIsRequester: row.author_is_requester === true,
    visibility: row.visibility as Visibility,
    body: row.body as string,
    createdAt: row.created_at as Date,
    citation: row.citation as TicketComment['citation'],
  };
}

function toAttachment(row: Record<string, unknown>): TicketAttachment {
  return {
    id: row.id as string,
    ticketId: row.ticket_id as string,
    visibility: row.visibility as Visibility,
    uploadedBy: row.uploaded_by as string,
    fileName: row.file_name as string,
    contentType: row.content_type as string,
    sizeBytes: Number(row.size_bytes),
    scanStatus: row.scan_status as ScanStatus,
    createdAt: row.created_at as Date,
  };
}

export { MAX_ATTACHMENT_BYTES };
