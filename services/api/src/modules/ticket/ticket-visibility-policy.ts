import type { AccessPolicy } from '../../common/authz/authz.js';

/**
 * チケットの閲覧ポリシー。**このファイルが唯一の定義である** (WP-P1-SEC-028 / NFR-SEC-002)。
 *
 * 一覧(`ticket-query.ts`)・詳細(`ticket.service.ts`)・コメントと添付
 * (`collaboration.service.ts`)・関連付けとMerge(`relation.service.ts`)は、
 * すべてこの定数を参照する。**写しを置かない。**
 *
 * 以前は同じ配列が4か所に書かれており、しかも一覧だけが `platform_auditor` を
 * 含んでいた。その結果、`platform_auditor` は組織の全チケットの件名・依頼者を
 * 一覧で見られるのに、詳細を開くと 404 になる — **一覧の方が広い**状態だった。
 * 写しを置くと、片方だけ直したときに同じ食い違いが再発する。
 *
 * ## 値は詳細側(旧 READ_POLICY)に合わせる = fail closed
 *
 * `platform_auditor` は**含めない**。組織をまたいで監査するロールであり、
 * 組織内のチケット一覧を読む必要はない、という安全側の暫定判断である
 * (製品判断ではない。[[WP-P1-SEC-028]] §1 / 00.6_Decision_Register DEC-010)。
 * 拡張する場合は、可視範囲・監査目的・保持を定めた後続WPで行う。
 *
 * ## 遷移(TRANSITION_POLICY)とは混ぜない
 *
 * 「見られる」と「状態を動かせる」は別である。混ぜると、閲覧だけを広げた
 * つもりで遷移まで広がる。遷移の許可は `ticket.service.ts` が持つ。
 */
export const TICKET_READ_POLICY: AccessPolicy = {
  /** 組織内の全チケットを見られるロール。ここに無いロールは自分の起票のみ。 */
  organizationWide: ['agent', 'org_admin', 'auditor', 'platform_admin'],
  /** 依頼者本人は自分の起票を見られる。 */
  allowOwner: true,
};

// 参照側が配列を書き換えると、一覧・詳細・コラボレーションが同時に別物になる。
// 型ではなく実行時にも「定義が動かない」ことを固定する。
Object.freeze(TICKET_READ_POLICY.organizationWide);
Object.freeze(TICKET_READ_POLICY);
