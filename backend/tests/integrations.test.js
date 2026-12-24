const path = require("node:path");
const os = require("node:os");
process.env.DATABASE_PATH = path.join(os.tmpdir(), `wa-int-${process.pid}-${Date.now()}.db`);
Object.assign(process.env, {
  SKIPCASH_MODE: "skipcash", SKIPCASH_WEBHOOK_KEY: "test_key",
  WHATSAPP_MODE: "cloud", WHATSAPP_TEST_RECIPIENT: "910000000000",
  WHATSAPP_ACCESS_TOKEN: "fake", WHATSAPP_PHONE_NUMBER_ID: "1", WHATSAPP_API_VERSION: "v0.0",
});
const crypto = require("node:crypto");
const request = require("supertest");
const axios = require("axios");
const app = require("../src/server");
const db = require("../src/config/database");

const audit = db.prepare("INSERT INTO audits (website_url, final_url, status_code) VALUES ('https://a.test', 'https://a.test', 200)").run().lastInsertRowid;
const addLead = (phone) => db.prepare("INSERT INTO lead_followups (audit_id, lead_name, phone, whatsapp_opt_in) VALUES (?, 'Fictional Lead', ?, 1)").run(audit, phone).lastInsertRowid;
const send = (lead) => request(app).post(`/api/audits/${audit}/lead/${lead}/send-whatsapp`);

afterAll(() => db.close());
afterEach(() => jest.restoreAllMocks());

test("signed SkipCash webhook pays once; bad signature changes nothing", async () => {
  const id = db.prepare("INSERT INTO payments (audit_id, provider_reference, amount, payment_mode, skipcash_payment_id) VALUES (?, 'ref-1', '49.00', 'skipcash', 'sc-1')").run(audit).lastInsertRowid;
  const body = { PaymentId: "sc-1", Amount: "49.00", StatusId: 2, TransactionId: "ref-1" };
  const signature = crypto.createHmac("sha256", "test_key").update("PaymentId=sc-1,Amount=49.00,StatusId=2,TransactionId=ref-1").digest("base64");
  const post = (auth) => request(app).post("/api/audits/skipcash/webhook").set("Authorization", auth).send(body);
  const status = () => db.prepare("SELECT status FROM payments WHERE id = ?").get(id).status;

  expect((await post("wrong")).status).toBe(401);
  expect(status()).toBe("pending");
  expect((await post(signature)).status).toBe(200);
  expect((await post(signature)).status).toBe(200);
  expect(status()).toBe("paid");
  expect(db.prepare("SELECT COUNT(*) n FROM payment_events WHERE payment_id = ?").get(id).n).toBe(1);
});

test("cloud mode blocks unapproved recipients without calling Meta", async () => {
  const post = jest.spyOn(axios, "post");
  expect((await send(addLead("911111111111"))).status).toBe(403);
  expect(post).not.toHaveBeenCalled();
});

test("cloud provider failure is recorded with a safe category", async () => {
  jest.spyOn(axios, "post").mockRejectedValue({ response: { data: { error: { code: 190 } } } });
  const lead = addLead("910000000000");
  expect((await send(lead)).status).toBe(502);
  expect(db.prepare("SELECT status, error_category FROM whatsapp_attempts WHERE lead_id = ?").get(lead)).toEqual({ status: "failed", error_category: "meta_190" });
});
