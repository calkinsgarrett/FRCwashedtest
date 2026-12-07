CREATE TABLE leaderboard (
  id INTEGER PRIMARY KEY,
  attempt_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
  wrong INTEGER NOT NULL CHECK (wrong BETWEEN 0 AND 25),
  correct INTEGER NOT NULL CHECK (correct BETWEEN 0 AND 25 - wrong)
);

CREATE INDEX leaderboard_rank ON leaderboard (wrong, correct DESC, id);
