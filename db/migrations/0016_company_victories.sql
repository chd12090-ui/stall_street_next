CREATE TABLE friend_company_victories (
  room_code TEXT PRIMARY KEY NOT NULL REFERENCES friend_rooms(code) ON DELETE CASCADE,
  day INTEGER NOT NULL,
  issued INTEGER NOT NULL CHECK (issued > 0),
  rule TEXT NOT NULL CHECK (rule IN ('majority','all-shares')),
  winners TEXT NOT NULL
) WITHOUT ROWID;
