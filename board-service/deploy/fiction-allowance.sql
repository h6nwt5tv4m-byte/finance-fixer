CREATE TABLE IF NOT EXISTS replies(
    owner TEXT NOT NULL, work TEXT NOT NULL, job TEXT NOT NULL,
    until INTEGER NOT NULL, done INTEGER NOT NULL CHECK(done IN (0,1)),
    PRIMARY KEY(work,job)
);
CREATE INDEX IF NOT EXISTS member_replies ON replies(owner,done,until);
