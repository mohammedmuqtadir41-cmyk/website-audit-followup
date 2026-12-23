require("dotenv").config();
const db = require("./config/database");

const existing = db.prepare("SELECT id FROM audits WHERE website_url = ?").get("https://demo.example.test/");
if (existing) {
  console.log(`Fictional demo data already exists (audit ${existing.id}).`);
  db.close();
  process.exit(0);
}
const createDemo = db.transaction(() => {
  const audit = db.prepare(`INSERT INTO audits (website_url, final_url, status_code, title, meta_description, canonical_url, first_h1, og_title, og_description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    "https://demo.example.test/", "https://demo.example.test/", 200,
    "Fictional Demo Website", "Demo metadata for local testing only.",
    "https://demo.example.test/", "Welcome to the demo", "Fictional Demo Website", "A synthetic example record.",
  );
  const lead = db.prepare(`INSERT INTO lead_followups (audit_id, lead_name, phone, whatsapp_opt_in, consent_at, message_status) VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP, 'not_sent')`).run(audit.lastInsertRowid, "Alex Example (Fictional)", "+10000000000");
  return { auditId: audit.lastInsertRowid, leadId: lead.lastInsertRowid };
});
const result = createDemo();
console.log(`Seeded fictional demo audit ${result.auditId} and lead ${result.leadId}. No messages or payments were sent.`);
db.close();
