const request = require("supertest");
const app = require("../src/server");
const db = require("../src/config/database");

let auditId;

beforeAll(() => {
  process.env.WHATSAPP_MODE = "mock";
  process.env.SKIPCASH_MODE = "mock";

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
    const paymentResponse = await request(app).post(
      `/api/audits/${auditId}/payment`,
    );

    expect(paymentResponse.status).toBe(201);

    const paymentId = paymentResponse.body.paymentId;
    const eventId = `test-event-${paymentId}`;

    const firstEvent = await request(app)
      .post(`/api/audits/payment/${paymentId}/mock-event`)
      .send({
        eventId,
        status: "paid",
      });

    expect(firstEvent.body.result).toBe("updated");

    const duplicateEvent = await request(app)
      .post(`/api/audits/payment/${paymentId}/mock-event`)
      .send({
        eventId,
        status: "paid",
      });

    expect(duplicateEvent.body.result).toBe("duplicate");

    const savedPayment = db
      .prepare("SELECT status FROM payments WHERE id = ?")
      .get(paymentId);

    expect(savedPayment.status).toBe("paid");
  });
});
