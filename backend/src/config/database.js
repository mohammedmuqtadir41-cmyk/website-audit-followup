const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

// Create data folder if it doesn't exist

const configuredPath = process.env.DATABASE_PATH;
const dataDirectory = process.env.VERCEL
  ? "/tmp"
  : path.join(__dirname, "../../data");

fs.mkdirSync(dataDirectory, { recursive: true });

const dbPath = configuredPath ? path.resolve(configuredPath) : path.join(dataDirectory, "website-audit.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });


const db = new Database(dbPath);

// Enable foreign key relationships
db.pragma("foreign_keys = ON");

// Create audits table
db.exec(`
  CREATE TABLE IF NOT EXISTS audits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    website_url TEXT NOT NULL,
    final_url TEXT NOT NULL,
    status_code INTEGER NOT NULL,
    title TEXT,
    meta_description TEXT,
    canonical_url TEXT,
    first_h1 TEXT,
    og_title TEXT,
    og_description TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS lead_followups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    audit_id INTEGER NOT NULL,
    lead_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    whatsapp_opt_in INTEGER NOT NULL DEFAULT 0,
    consent_at TEXT,
    message_status TEXT DEFAULT 'not_sent',
    provider_message_id TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (audit_id) REFERENCES audits(id)
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS whatsapp_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER NOT NULL,
    mode TEXT NOT NULL,
    status TEXT NOT NULL,
    provider_message_id TEXT,
    error_category TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (lead_id) REFERENCES lead_followups(id)
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    audit_id INTEGER NOT NULL,
    provider_reference TEXT NOT NULL UNIQUE,
    amount TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'QAR',
    payment_mode TEXT NOT NULL DEFAULT 'mock',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (audit_id) REFERENCES audits(id)
  );

  CREATE TABLE IF NOT EXISTS payment_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_id INTEGER NOT NULL,
    event_id TEXT NOT NULL UNIQUE,
    event_status TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (payment_id) REFERENCES payments(id)
  );
`);

// Add SkipCash customer details to existing lead table
const leadColumns = {
  email: "TEXT",
  street: "TEXT",
  city: "TEXT",
  state: "TEXT",
  country: "TEXT",
  postal_code: "TEXT",
};

const existingColumns = db
  .prepare("PRAGMA table_info(lead_followups)")
  .all()
  .map((column) => column.name);

for (const [column, type] of Object.entries(leadColumns)) {
  if (!existingColumns.includes(column)) {
    db.exec(`ALTER TABLE lead_followups ADD COLUMN ${column} ${type}`);
  }
}

const attemptColumns = db.prepare("PRAGMA table_info(whatsapp_attempts)").all().map((column) => column.name);
if (!attemptColumns.includes("error_category")) db.exec("ALTER TABLE whatsapp_attempts ADD COLUMN error_category TEXT");

// ADD THIS NEW SECTION
const paymentColumns = {
  skipcash_payment_id: "TEXT",
  checkout_url: "TEXT",
};

const existingPaymentColumns = db
  .prepare("PRAGMA table_info(payments)")
  .all()
  .map((column) => column.name);

for (const [column, type] of Object.entries(paymentColumns)) {
  if (!existingPaymentColumns.includes(column)) {
    db.exec(`ALTER TABLE payments ADD COLUMN ${column} ${type}`);
  }
}

// Keep startup logs free of database paths and user data.

module.exports = db;
