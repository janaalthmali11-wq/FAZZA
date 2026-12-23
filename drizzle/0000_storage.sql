CREATE TABLE profiles (sid TEXT PRIMARY KEY, payload TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE events (sid TEXT NOT NULL, eid TEXT NOT NULL, payload TEXT NOT NULL, recorded INTEGER DEFAULT (unixepoch()), PRIMARY KEY (sid,eid));
