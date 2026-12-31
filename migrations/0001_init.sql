-- Complete initial schema for a fresh D1 database.
-- Library content is stored as normalized per-book / per-chapter rows with
-- per-row revisions (optimistic locking) and trigger-maintained byte totals.

-- Sessions and login rate-limit buckets.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  credential_version TEXT NOT NULL
);
CREATE INDEX sessions_expiry ON sessions(expires_at);

CREATE TABLE login_attempts (
  bucket TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX login_attempts_expiry ON login_attempts(expires_at);

-- Hash of the IP that last logged in successfully, used to keep the sole
-- account reachable when the global failure bucket is flooded.
CREATE TABLE login_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_ip_hash TEXT NOT NULL DEFAULT ''
);
INSERT INTO login_state (id) VALUES (1);

-- Books.
CREATE TABLE books (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  author TEXT NOT NULL DEFAULT '',
  genre TEXT,
  description TEXT NOT NULL DEFAULT '',
  cover_style TEXT NOT NULL DEFAULT 'ink',
  target_words INTEGER,
  position INTEGER NOT NULL DEFAULT 0,
  revision INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Chapters belong to a book; ids are unique per book.
CREATE TABLE chapters (
  book_id INTEGER NOT NULL,
  id INTEGER NOT NULL,
  position INTEGER NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  word_count INTEGER NOT NULL DEFAULT 0,
  revision INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (book_id, id)
);
CREATE INDEX chapters_order ON chapters(book_id, position, id);

-- Chapter snapshots (history).
CREATE TABLE chapter_snapshots (
  id TEXT PRIMARY KEY,
  book_id INTEGER NOT NULL,
  chapter_id INTEGER NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX snapshots_chapter ON chapter_snapshots(book_id, chapter_id, created_at DESC);

-- Per-book byte counters maintained by triggers, so saves do not rescan every
-- chapter and snapshot.
CREATE TABLE book_totals (
  book_id INTEGER PRIMARY KEY,
  bytes INTEGER NOT NULL DEFAULT 0
);

CREATE TRIGGER books_totals_insert AFTER INSERT ON books BEGIN
  INSERT OR IGNORE INTO book_totals (book_id, bytes) VALUES (NEW.id, 0);
END;

CREATE TRIGGER books_totals_delete AFTER DELETE ON books BEGIN
  DELETE FROM book_totals WHERE book_id = OLD.id;
END;

CREATE TRIGGER chapters_totals_insert AFTER INSERT ON chapters BEGIN
  UPDATE book_totals SET bytes = bytes + length(CAST(NEW.content AS BLOB)) WHERE book_id = NEW.book_id;
END;

CREATE TRIGGER chapters_totals_update AFTER UPDATE OF content ON chapters BEGIN
  UPDATE book_totals SET bytes = bytes + length(CAST(NEW.content AS BLOB)) - length(CAST(OLD.content AS BLOB)) WHERE book_id = NEW.book_id;
END;

CREATE TRIGGER chapters_totals_delete AFTER DELETE ON chapters BEGIN
  UPDATE book_totals SET bytes = bytes - length(CAST(OLD.content AS BLOB)) WHERE book_id = OLD.book_id;
END;

CREATE TRIGGER snapshots_totals_insert AFTER INSERT ON chapter_snapshots BEGIN
  UPDATE book_totals SET bytes = bytes + length(CAST(NEW.content AS BLOB)) WHERE book_id = NEW.book_id;
END;

CREATE TRIGGER snapshots_totals_delete AFTER DELETE ON chapter_snapshots BEGIN
  UPDATE book_totals SET bytes = bytes - length(CAST(OLD.content AS BLOB)) WHERE book_id = OLD.book_id;
END;
