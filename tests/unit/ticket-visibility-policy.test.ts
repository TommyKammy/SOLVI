/**
 * チケットの閲覧ポリシー (WP-P1-SEC-028 / NFR-SEC-001 / NFR-SEC-002)。
 *
 * 一覧(`ticket-query.ts`)と詳細(`ticket.service.ts`)は、同じ
 * `ticket-visibility-policy.ts` の定義を参照する。ここでは **RoleCode の全値**に
 * ついて「一覧の可視ロール集合 = 詳細の可視ロール集合」を表明する。
 *
 * 片方だけにロールを足す・消すと、このテストが落ちる。
 * DB は使わない(判定は純粋関数と SQL 組み立てだけで確認できる)。
 */
import { describe, expect, it } from 'vitest';
import {
  canAccess,
  type AuthzContext,
  type RoleCode,
} from '../../services/api/src/common/authz/authz.js';
import { TICKET_READ_POLICY } from '../../services/api/src/modules/ticket/ticket-visibility-policy.js';
import {
  buildListQuery,
  visibilityScope,
} from '../../services/api/src/modules/ticket/ticket-query.js';

const ORGANIZATION_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_ORGANIZATION_ID = '00000000-0000-4000-8000-000000000002';
const USER_ID = '00000000-0000-4000-8000-0000000000aa';
const OTHER_USER_ID = '00000000-0000-4000-8000-0000000000bb';
const PAST = new Date('2026-01-01T00:00:00Z');

/**
 * RoleCode の全値。**Record<RoleCode, true> で列挙する。**
 *
 * RoleCode に値を足してここへ書き忘れると型エラーになる。
 * 全値を舐めないテストにして、追加したロールを検証から漏らさない。
 */
const ROLES: Record<RoleCode, true> = {
  platform_admin: true,
  platform_auditor: true,
  org_admin: true,
  agent: true,
  approver: true,
  auditor: true,
  catalog_editor: true,
  requester: true,
};
const ALL_ROLE_CODES = Object.keys(ROLES) as RoleCode[];

/** platform スコープのロールは組織に属さない(role_binding_scope_org_consistency)。 */
const PLATFORM_ROLES = new Set<RoleCode>(['platform_admin', 'platform_auditor']);

function ctxFor(roleCode: RoleCode): AuthzContext {
  return {
    organizationId: ORGANIZATION_ID,
    principal: {
      userId: USER_ID,
      status: 'active',
      bindings: [
        {
          roleCode,
          organizationId: PLATFORM_ROLES.has(roleCode) ? null : ORGANIZATION_ID,
          validFrom: PAST,
          validUntil: null,
        },
      ],
    },
  };
}

/** 一覧が組織全体を対象にしているか。**実際に生成される WHERE 句**で判定する。 */
function listIsOrganizationWide(ctx: AuthzContext): boolean {
  const query = buildListQuery(ctx, { limit: 20 });
  const ownFilter = query.countSql.includes('t.requester_id =');
  // 表示用の scope と実際の絞り込みが食い違わないこと。
  expect(ownFilter).toBe(visibilityScope(ctx) === 'own');
  return !ownFilter;
}

/** 詳細が組織全体を対象にしているか。所有者でないチケットで判定する。 */
function detailIsOrganizationWide(ctx: AuthzContext): boolean {
  return canAccess(
    ctx,
    { organizationId: ORGANIZATION_ID, ownerUserId: OTHER_USER_ID },
    TICKET_READ_POLICY,
  );
}

describe('チケットの可視ポリシー (WP-P1-SEC-028)', () => {
  it.each(ALL_ROLE_CODES)('%s: 一覧の可視ロール集合 = 詳細の可視ロール集合', (roleCode) => {
    const ctx = ctxFor(roleCode);

    // これが本WPの中心。片方だけロールを足すと必ず落ちる。
    expect(listIsOrganizationWide(ctx)).toBe(detailIsOrganizationWide(ctx));
  });

  it.each(ALL_ROLE_CODES)('%s: 所有者の扱いも一覧と詳細で一致する', (roleCode) => {
    const ctx = ctxFor(roleCode);

    // 詳細: 依頼者本人は自分の起票を見られる(allowOwner)。
    expect(
      canAccess(ctx, { organizationId: ORGANIZATION_ID, ownerUserId: USER_ID }, TICKET_READ_POLICY),
    ).toBe(true);

    // 一覧: 自分の分は organization / own のどちらの範囲でも必ず含まれる。
    const query = buildListQuery(ctx, { limit: 20 });
    if (visibilityScope(ctx) === 'own') {
      expect(query.countSql).toContain('t.requester_id = $2');
    } else {
      expect(query.countSql).not.toContain('t.requester_id =');
    }
  });

  it.each(ALL_ROLE_CODES)('%s: 他組織のチケットは一覧・詳細のどちらにも出ない', (roleCode) => {
    const ctx = ctxFor(roleCode);

    // 詳細: 組織が違えばロールに関係なく拒否(組織境界を先に判定する)。
    expect(
      canAccess(
        ctx,
        { organizationId: OTHER_ORGANIZATION_ID, ownerUserId: USER_ID },
        TICKET_READ_POLICY,
      ),
    ).toBe(false);

    // 一覧: 組織条件は常に WHERE 句の先頭に入る。
    expect(buildListQuery(ctx, { limit: 20 }).countSql).toContain('t.organization_id = $1');
  });

  it('値は詳細側(旧 READ_POLICY)に合わせて fail closed になっている', () => {
    // 現行の詳細側と同一の集合。ここを変えるときは決定台帳の再検討条件を満たすこと。
    expect([...TICKET_READ_POLICY.organizationWide].sort()).toEqual([
      'agent',
      'auditor',
      'org_admin',
      'platform_admin',
    ]);
    // platform_auditor は組織内チケットの一覧可視を持たない(意図 / DEC-010)。
    expect(TICKET_READ_POLICY.organizationWide).not.toContain('platform_auditor');
    expect(TICKET_READ_POLICY.allowOwner).toBe(true);
  });

  it('共有定義は参照側から書き換えられない', () => {
    expect(Object.isFrozen(TICKET_READ_POLICY)).toBe(true);
    expect(Object.isFrozen(TICKET_READ_POLICY.organizationWide)).toBe(true);
  });
});
