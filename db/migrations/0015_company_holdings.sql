CREATE TABLE friend_company_holdings (
  member_id TEXT NOT NULL,
  day INTEGER NOT NULL,
  shares INTEGER NOT NULL CHECK(shares >= 0),
  PRIMARY KEY(member_id, day)
) WITHOUT ROWID;
--> statement-breakpoint
INSERT INTO friend_company_holdings(member_id, day, shares)
SELECT s.member_id, (s.captured_at + 32400000) / 86400000 - unixepoch('2026-11-16') / 86400,
  COALESCE((SELECT CAST(json_extract(p.value, '$.qty') AS INTEGER) FROM json_each(s.positions) p
    WHERE json_extract(p.value, '$.code') = 'BTJH'), 0)
FROM friend_trading_snapshots s;
