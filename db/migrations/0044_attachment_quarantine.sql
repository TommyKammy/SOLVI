-- 添付の検疫鍵と配信鍵の分離 (WP-P1-SEC-035 / ADR-0031)
--
-- 目的: クライアントが書き込める鍵を検疫領域だけにし、配信鍵はサーバ側でだけ作る。
--
-- 既存行は quarantine_key IS NULL のまま(移行前)。配信条件の変更と
-- 既存添付のバックフィルは WP-P1-SEC-037 で行う。
--
-- +migrate up

ALTER TABLE ticket_attachment ADD COLUMN quarantine_key text;
ALTER TABLE ticket_attachment ADD COLUMN promoted_at timestamptz;

-- 検疫鍵は検疫領域のものだけを受け付ける。形式の取り違えをDBで止める。
ALTER TABLE ticket_attachment
  ADD CONSTRAINT ticket_attachment_quarantine_key_prefix
  CHECK (quarantine_key IS NULL OR quarantine_key LIKE 'quarantine/%');

COMMENT ON COLUMN ticket_attachment.storage_key IS
  '配信鍵。クライアントはこの鍵へ書き込めない。昇格後にだけ配信する(ADR-0031)。';
COMMENT ON COLUMN ticket_attachment.quarantine_key IS
  '検疫鍵。クライアントが書き込める唯一の鍵。検査と昇格の後に削除する(ADR-0031)。';
COMMENT ON COLUMN ticket_attachment.promoted_at IS
  '検査済みbytesを配信鍵へ昇格した時刻。NULL は未昇格(配信しない)。';

-- +migrate down

ALTER TABLE ticket_attachment DROP CONSTRAINT IF EXISTS ticket_attachment_quarantine_key_prefix;
ALTER TABLE ticket_attachment DROP COLUMN IF EXISTS promoted_at;
ALTER TABLE ticket_attachment DROP COLUMN IF EXISTS quarantine_key;
