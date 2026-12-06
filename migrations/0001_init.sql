-- Schema
CREATE TABLE staff (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  department TEXT NOT NULL,
  approval_level INTEGER NOT NULL DEFAULT 2,
  manager_id INTEGER REFERENCES staff(id),
  hr_id INTEGER REFERENCES staff(id),
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id INTEGER NOT NULL REFERENCES staff(id),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'staff',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL
);

CREATE TABLE leave_types (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE leave_balances (
  staff_id INTEGER NOT NULL REFERENCES staff(id),
  leave_type_code TEXT NOT NULL REFERENCES leave_types(code),
  balance REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (staff_id, leave_type_code)
);

CREATE TABLE leave_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id INTEGER NOT NULL REFERENCES staff(id),
  leave_type_code TEXT NOT NULL REFERENCES leave_types(code),
  day_type TEXT NOT NULL DEFAULT 'full',
  half_session TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  days REAL NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_l1',
  approval_level_required INTEGER NOT NULL,
  manager_id INTEGER REFERENCES staff(id),
  hr_id INTEGER REFERENCES staff(id),
  manager_action TEXT,
  manager_acted_at TEXT,
  hr_action TEXT,
  hr_acted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE holidays (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'public'
);

CREATE INDEX idx_leave_requests_staff ON leave_requests(staff_id);
CREATE INDEX idx_leave_requests_status ON leave_requests(status);
CREATE INDEX idx_staff_status ON staff(status);
