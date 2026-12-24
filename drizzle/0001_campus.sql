CREATE TABLE listings(id TEXT PRIMARY KEY,owner TEXT NOT NULL,title TEXT NOT NULL,details TEXT NOT NULL,place TEXT NOT NULL,duration TEXT NOT NULL,photo TEXT NOT NULL,closed INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE loans(id TEXT PRIMARY KEY,listing TEXT NOT NULL,borrower TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'Pending',arrived INTEGER NOT NULL DEFAULT 0,received INTEGER NOT NULL DEFAULT 0,UNIQUE(listing,borrower));
--> statement-breakpoint
CREATE UNIQUE INDEX one_accepted ON loans(listing) WHERE status='Accepted';
--> statement-breakpoint
CREATE TABLE chat(id INTEGER PRIMARY KEY AUTOINCREMENT,loan TEXT NOT NULL,sender TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX chat_order ON chat(loan,id);
