CREATE TABLE balance_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id INTEGER NOT NULL REFERENCES staff(id),
  leave_type_code TEXT NOT NULL REFERENCES leave_types(code),
  amount REAL NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  approver_id INTEGER REFERENCES staff(id),
  acted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_balance_requests_staff ON balance_requests(staff_id);
CREATE INDEX idx_balance_requests_status ON balance_requests(status);
