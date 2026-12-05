/**
 * 署名付きURLの形と上限 (ADR-0031 / WP-P1-SEC-035)。
 *
 * 実地の検証は tests/security/object-storage.test.ts(実際に PUT/GET する)が行う。
 * ここでは **署名対象ヘッダーと TTL** を固定する。DB も Object Storage も要らない。
 */
import { describe, it, expect } from 'vitest';
import {
  S3CompatibleStorage,
  MAX_SIGNED_PUT_TTL_SECONDS,
  MAX_SIGNED_URL_TTL_SECONDS,
  generateDeliveryKey,
  generateQuarantineKey,
} from '@solvi/shared';

const storage = new S3CompatibleStorage({
  endpoint: 'http://127.0.0.1:9100',
  bucket: 'solvi-attachments',
  accessKey: 'test-access',
  secretKey: 'test-secret',
  region: 'ap-northeast-1',
});

const ATTACHMENT_ID = '00000000-0000-4000-9000-0000000000dd';
const ORGANIZATION_ID = '00000000-0000-4000-9000-000000000001';

describe('presignPut (ADR-0031)', () => {
  it('TTL をアップロード用の上限(300秒)に切り詰める', () => {
    const signed = storage.presignPut('quarantine/x/y', 3600, 'image/png', 1024);
    expect(signed.ttlSeconds).toBe(MAX_SIGNED_PUT_TTL_SECONDS);
    expect(MAX_SIGNED_PUT_TTL_SECONDS).toBeLessThan(MAX_SIGNED_URL_TTL_SECONDS);
    expect(new URL(signed.url).searchParams.get('X-Amz-Expires')).toBe(
      String(MAX_SIGNED_PUT_TTL_SECONDS),
    );
  });

  it('Content-Type と Content-Length を署名対象に含める', () => {
    const signed = storage.presignPut('quarantine/x/y', 300, 'image/png', 2048);
    expect(new URL(signed.url).searchParams.get('X-Amz-SignedHeaders')).toBe(
      'content-length;content-type;host',
    );
  });

  it('presignGet は host だけを署名し、10分上限を維持する', () => {
    const signed = storage.presignGet('delivery/x', 3600, 'report.pdf');
    expect(signed.ttlSeconds).toBe(MAX_SIGNED_URL_TTL_SECONDS);
    expect(new URL(signed.url).searchParams.get('X-Amz-SignedHeaders')).toBe('host');
  });
});

describe('オブジェクトキー (ADR-0031 / 脅威 T-16)', () => {
  it('検疫鍵と配信鍵は別で、組織やチケットの情報を含まない', () => {
    const quarantine = generateQuarantineKey(ATTACHMENT_ID);
    const delivery = generateDeliveryKey(ATTACHMENT_ID);
    expect(quarantine).toMatch(new RegExp(`^quarantine/${ATTACHMENT_ID}/[0-9a-f]{32}$`));
    expect(delivery).toBe(`delivery/${ATTACHMENT_ID}`);
    expect(quarantine).not.toBe(delivery);
    for (const key of [quarantine, delivery]) {
      // 組織IDは鍵に含めない(T-16)。添付IDは含むが、UUID で推測できない。
      expect(key).not.toContain(ORGANIZATION_ID);
      expect(key).not.toContain('INC-');
      expect(key).not.toContain('report');
    }
  });

  it('検疫鍵は呼ぶたびに変わる(同じ添付IDでも再利用しない)', () => {
    const a = generateQuarantineKey(ATTACHMENT_ID);
    const b = generateQuarantineKey(ATTACHMENT_ID);
    expect(a).not.toBe(b);
  });
});
