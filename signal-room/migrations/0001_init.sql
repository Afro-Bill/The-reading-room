-- Signal Room by Black Rabbit — initial schema.
-- All times are milliseconds since the Unix epoch (UTC).

-- One row per client room (a Telegram group). Built for many rooms from day one.
CREATE TABLE rooms (
  id             INTEGER PRIMARY KEY,
  name           TEXT    NOT NULL,
  chat_id        INTEGER UNIQUE,            -- Telegram group id, set when the bot is linked with /link
  chat_title     TEXT,
  link_code      TEXT    UNIQUE,            -- one-time code used with /link inside the group
  status         TEXT    NOT NULL DEFAULT 'active',  -- active | paused
  pause_reason   TEXT,                      -- manual | billing
  test_mode      INTEGER NOT NULL DEFAULT 0, -- 1: a day lasts 4 seconds, so a month is 2 minutes
  default_plan   TEXT    NOT NULL DEFAULT 'month',
  warn_days      INTEGER NOT NULL DEFAULT 3,
  monthly_fee    TEXT,                      -- what the client pays Black Rabbit, free text e.g. "$40"
  paid_until     INTEGER,                   -- service paid up to this time; NULL = not billed
  grace_days     INTEGER NOT NULL DEFAULT 5,
  bill_notice_day TEXT,                     -- YYYY-MM-DD of the last fee reminder
  created_at     INTEGER NOT NULL
);

-- Who may open the dashboard for a room: the owner and his helpers.
CREATE TABLE staff (
  room_id   INTEGER NOT NULL REFERENCES rooms(id),
  tg_id     INTEGER NOT NULL,
  name      TEXT,
  role      TEXT    NOT NULL DEFAULT 'helper',  -- owner | helper
  notify    INTEGER NOT NULL DEFAULT 1,         -- gets expiry and removal messages
  added_at  INTEGER NOT NULL,
  PRIMARY KEY (room_id, tg_id)
);
CREATE INDEX staff_tg ON staff(tg_id);

-- Paying members of a room.
CREATE TABLE members (
  id          INTEGER PRIMARY KEY,
  room_id     INTEGER NOT NULL REFERENCES rooms(id),
  tg_id       INTEGER,                     -- NULL until we learn it (imported by @username only)
  username    TEXT,
  first_name  TEXT,
  last_name   TEXT,
  note        TEXT,                        -- phone number or anything he wants to search by
  status      TEXT    NOT NULL DEFAULT 'active',  -- active | removed | untracked (seen in the group, no date yet)
  in_group    INTEGER NOT NULL DEFAULT 1,
  vip         INTEGER NOT NULL DEFAULT 0,  -- never removed
  plan        TEXT,
  joined_at   INTEGER NOT NULL,
  expires_at  INTEGER,
  removed_at  INTEGER,
  warned_for  INTEGER,                     -- the expires_at value we already warned the owner about
  updated_at  INTEGER NOT NULL
);
CREATE UNIQUE INDEX members_room_tg ON members(room_id, tg_id) WHERE tg_id IS NOT NULL;
CREATE INDEX members_room_status_exp ON members(room_id, status, expires_at);
CREATE INDEX members_room_username ON members(room_id, username COLLATE NOCASE);

-- History: who was added, renewed or removed, and when.
CREATE TABLE events (
  id          INTEGER PRIMARY KEY,
  room_id     INTEGER NOT NULL,
  member_id   INTEGER,
  type        TEXT    NOT NULL,  -- joined rejoined added imported seen renewed set_expiry removed expired left vip_on vip_off undo linked
  actor       TEXT    NOT NULL,  -- "bot", "system" or the staff member's name
  actor_id    INTEGER,
  detail      TEXT,
  prev_state  TEXT,              -- JSON snapshot used by Undo
  undone      INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);
CREATE INDEX events_room_time ON events(room_id, created_at DESC);
CREATE INDEX events_member ON events(member_id, id DESC);

-- Win/loss log. Rows can never be edited or deleted; a correction is a new row that points at the old one.
CREATE TABLE signals (
  id             INTEGER PRIMARY KEY,
  room_id        INTEGER NOT NULL,
  instrument     TEXT    NOT NULL DEFAULT 'NAS100',
  direction      TEXT    NOT NULL,   -- buy | sell
  result         TEXT    NOT NULL,   -- win | loss | be
  points         REAL    NOT NULL DEFAULT 0,
  note           TEXT,
  corrects_id    INTEGER REFERENCES signals(id),
  correction_reason TEXT,
  created_by     TEXT    NOT NULL,
  created_by_id  INTEGER,
  created_at     INTEGER NOT NULL
);
CREATE INDEX signals_room ON signals(room_id, created_at);
CREATE UNIQUE INDEX signals_one_correction ON signals(corrects_id) WHERE corrects_id IS NOT NULL;

CREATE TRIGGER signals_no_update BEFORE UPDATE ON signals
BEGIN SELECT RAISE(ABORT, 'The signal log is permanent. Add a correction instead.'); END;
CREATE TRIGGER signals_no_delete BEFORE DELETE ON signals
BEGIN SELECT RAISE(ABORT, 'The signal log is permanent. Add a correction instead.'); END;

-- Dashboard sign-in through the bot.
CREATE TABLE login_requests (
  nonce        TEXT PRIMARY KEY,
  tg_id        INTEGER,
  name         TEXT,
  approved_at  INTEGER,
  created_at   INTEGER NOT NULL
);

-- Small key/value store for health data: last runs, last error, bot info.
CREATE TABLE kv (
  key    TEXT PRIMARY KEY,
  value  TEXT
);
