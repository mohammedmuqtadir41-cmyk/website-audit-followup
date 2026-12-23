const request = require("supertest");
const crypto = require("crypto");
const app = require("../src/server");
const db = require("../src/config/database");

let auditId;

beforeAll(() => {
  process.env.WHATSAPP_MODE = "mock";
  process.env.SKIPCASH_MODE = "mock";
  process.env.WHATSAPP_APP_SECRET = "test_webhook_secret";

  // Create a test audit directly in SQLite.
  const result = db
    .prepare(
      `
    INSERT INTO audits (
      website_url,
      final_url,
      status_code,
      title
    )
    VALUES (?, ?, ?, ?)
  `,
    )
    .run("https://example.com", "https://example.com", 200, "Test Website");

  auditId = result.lastInsertRowid;
});

afterAll(() => {
  // Remove only the records created for this test audit.
  db.prepare(
    `
    DELETE FROM payment_events
    WHERE payment_id IN (
      SELECT id FROM payments WHERE audit_id = ?
    )
  `,
  ).run(auditId);

  db.prepare(
    `
    DELETE FROM payments WHERE audit_id = ?
  `,
  ).run(auditId);

  db.prepare(
    `
    DELETE FROM whatsapp_attempts
    WHERE lead_id IN (
      SELECT id FROM lead_followups WHERE audit_id = ?
    )
  `,
  ).run(auditId);

  db.prepare(
    `
    DELETE FROM lead_followups WHERE audit_id = ?
  `,
  ).run(auditId);

  db.prepare(
    `
    DELETE FROM audits WHERE id = ?
  `,
  ).run(auditId);

  db.close();
});

describe("Website Audit Application API Tests", () => {
  test("Should reject an invalid audit ID", async () => {
    const response = await request(app).get("/api/audits/invalid/activity");

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  test("Should reject lead creation without WhatsApp consent", async () => {
    const response = await request(app)
      .post(`/api/audits/${auditId}/lead`)
      .send({
        leadName: "Test Lead",
        phone: "1234567890",
        whatsappOptIn: false,
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("WhatsApp consent is required");
  });

  test("Should save a lead with WhatsApp consent", async () => {
    const response = await request(app)
      .post(`/api/audits/${auditId}/lead`)
      .send({
        leadName: "Test Lead",
        phone: "1234567890",
        email: "test@example.com",
        street: "123 Test Street",
        city: "Hyderabad",
        state: "TS",
        country: "IN",
        postalCode: "500001",
        whatsappOptIn: true,
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.leadId).toBeDefined();
  });

  test("Should generate outreach drafts", async () => {
    const response = await request(app).get(`/api/audits/${auditId}/outreach`);

    expect(response.status).toBe(200);
    expect(response.body.drafts.linkedin).toBeDefined();
    expect(response.body.drafts.whatsapp).toBeDefined();
  });

  test("Should ignore duplicate payment events", async () => {
    // Create a lead first
    const leadResponse = await request(app)
      .post(`/api/audits/${auditId}/lead`)
      .send({
        leadName: "Payment Test Customer",
        phone: "1234567890",
        email: "payment@example.com",
        street: "123 Test Street",
        city: "Hyderabad",
        state: "TS",
        country: "IN",
        postalCode: "500001",
        whatsappOptIn: true,
      });

    expect(leadResponse.status).toBe(201);

    const leadId = leadResponse.body.leadId;

    // Create payment using the lead ID
    const paymentResponse = await request(app)
      .post(`/api/audits/${auditId}/payment`)
      .send({ leadId });

    expect(paymentResponse.status).toBe(201);

    const paymentId = paymentResponse.body.paymentId;
    const eventId = `test-event-${paymentId}`;

    // First payment event
    const firstEvent = await request(app)
      .post(`/api/audits/payment/${paymentId}/mock-event`)
      .send({
        eventId,
        status: "paid",
      });

    expect(firstEvent.body.result).toBe("updated");

    // Duplicate payment event
    const duplicateEvent = await request(app)
      .post(`/api/audits/payment/${paymentId}/mock-event`)
      .send({
        eventId,
        status: "paid",
      });

    expect(duplicateEvent.body.result).toBe("duplicate");

    // Verify database status
    const savedPayment = db
      .prepare("SELECT status FROM payments WHERE id = ?")
      .get(paymentId);

    expect(savedPayment.status).toBe("paid");
  });
});

test("Should reject WhatsApp webhook with invalid signature", async () => {
  const response = await request(app)
    .post("/api/audits/webhook")
    .set("x-hub-signature-256", "sha256=invalid_signature")
    .send({
      object: "whatsapp_business_account",
      entry: [],
    });

  expect(response.status).toBe(401);
  expect(response.body.success).toBe(false);
  expect(response.body.message).toBe("Invalid webhook signature");
});

test("Should accept WhatsApp webhook with valid signature", async () => {
  const payload = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [],
  });

  const signature =
    "sha256=" +
    crypto
      .createHmac("sha256", process.env.WHATSAPP_APP_SECRET)
      .update(payload)
      .digest("hex");

  const response = await request(app)
    .post("/api/audits/webhook")
    .set("Content-Type", "application/json")
    .set("x-hub-signature-256", signature)
    .send(payload);

  expect(response.status).toBe(200);
});
