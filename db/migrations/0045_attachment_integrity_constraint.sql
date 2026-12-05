-- 検査済みの添付だけが clean であることをDBで強制する (WP-P1-SEC-037 / ADR-0031)
--
-- checksum_sha256 の全体 NOT NULL は取れない — pending/failed の行はハッシュを持たないため。
-- 代わりに **clean の行だけ**が checksum と promoted_at を持つことを制約で保証する。
-- 既存行は WP-P1-SEC-037 のバックフィルで checksum/promoted_at を埋めるか failed にする。
--
-- +migrate up

ALTER TABLE ticket_attachment
  ADD CONSTRAINT ticket_attachment_clean_requires_integrity
  CHECK (scan_status <> 'clean' OR (checksum_sha256 IS NOT NULL AND promoted_at IS NOT NULL));

-- +migrate down

ALTER TABLE ticket_attachment DROP CONSTRAINT IF EXISTS ticket_attachment_clean_requires_integrity;
