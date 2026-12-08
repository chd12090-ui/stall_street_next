-- Replace five old shares with one current share in the shared register.
UPDATE friend_company_holdings SET shares=shares / 5;
--> statement-breakpoint
UPDATE friend_trading_snapshots
SET positions=(
  SELECT json_group_array(json(
    CASE WHEN json_extract(p.value,'$.code')='BTJH'
      THEN json_set(p.value,
        '$.qty', CAST(json_extract(p.value,'$.qty') / 5 AS INTEGER),
        '$.average', json_extract(p.value,'$.average') * 5,
        '$.costKRW', ROUND(json_extract(p.value,'$.costKRW') *
          CAST(json_extract(p.value,'$.qty') / 5 AS INTEGER) * 5 / CAST(json_extract(p.value,'$.qty') AS REAL)))
      ELSE p.value
    END
  ))
  FROM json_each(friend_trading_snapshots.positions) p
  WHERE json_extract(p.value,'$.code')<>'BTJH' OR json_extract(p.value,'$.qty')>=5
)
WHERE EXISTS (
  SELECT 1 FROM json_each(friend_trading_snapshots.positions) p WHERE json_extract(p.value,'$.code')='BTJH'
);
