ALTER TABLE friend_room_members ADD COLUMN avatar INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE friend_room_members ADD COLUMN chat_alerts INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE friend_room_members ADD COLUMN spy_alerts INTEGER NOT NULL DEFAULT 1;
