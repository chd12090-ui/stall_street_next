-- Retire 16-character game rooms and the records scoped to those rooms.
DELETE FROM friend_messages WHERE length(room_code) = 16;
--> statement-breakpoint
DELETE FROM friend_intimidations WHERE length(room_code) = 16;
--> statement-breakpoint
DELETE FROM friend_spy_reports WHERE length(room_code) = 16;
--> statement-breakpoint
DELETE FROM room_member_progress WHERE length(room_code) = 16;
--> statement-breakpoint
DELETE FROM market_rituals WHERE length(room_code) = 16;
--> statement-breakpoint
DELETE FROM server_election_votes WHERE length(room_code) = 16;
--> statement-breakpoint
DELETE FROM friend_company_victories WHERE length(room_code) = 16;
--> statement-breakpoint
DELETE FROM friend_company_holdings WHERE member_id GLOB 'room/????????????????/*';
--> statement-breakpoint
DELETE FROM friend_trading_snapshots WHERE member_id GLOB 'room/????????????????/*';
--> statement-breakpoint
DELETE FROM server_election_resets WHERE member_id GLOB 'room/????????????????/*';
--> statement-breakpoint
DELETE FROM friend_room_members WHERE length(room_code) = 16;
--> statement-breakpoint
DELETE FROM friend_rooms WHERE length(code) = 16;
