const path = require("node:path");
const os = require("node:os");
const fs = require("node:fs");
process.env.NODE_ENV = "test";
process.env.DATABASE_PATH = path.join(os.tmpdir(), `website-audit-tests-${process.pid}.db`);
try { fs.unlinkSync(process.env.DATABASE_PATH); } catch {}
process.env.WHATSAPP_MODE = "mock";
process.env.SKIPCASH_MODE = "mock";
process.env.WHATSAPP_APP_SECRET = "test_webhook_secret";
const request = require("supertest");
const crypto = require("crypto");
const app = require("../src/server");
const db = require("../src/config/database");
const axios = require("axios");
const dns = require("node:dns");
const { auditWebsite, validateHostname } = require("../src/services/website.service");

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
  test("extracts metadata from a controlled mocked HTML response", async () => {
    const dnsSpy = jest.spyOn(dns.promises, "lookup").mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
    const axiosSpy = jest.spyOn(axios, "get").mockResolvedValue({
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
      data: '<html><head><title>Known Test Page</title><meta name="description" content="Test description"><link rel="canonical" href="https://public.example/canonical"><meta property="og:title" content="Social title"><meta property="og:description" content="Social description"></head><body><h1>First heading</h1></body></html>',
    });
    try {
      const result = await auditWebsite("https://public.example");
      expect(result.statusCode).toBe(200);
      expect(result.title).toBe("Known Test Page");
      expect(result.metaDescription).toBe("Test description");
      expect(result.firstH1).toBe("First heading");
      expect(result.ogTitle).toBe("Social title");
    } finally { dnsSpy.mockRestore(); axiosSpy.mockRestore(); }
  });

  test("rejects localhost and loopback IPs as prohibited audit destinations", async () => {
    await expect(validateHostname("localhost")).rejects.toThrow(/Local or internal/);
    await expect(validateHostname("127.0.0.1")).rejects.toThrow(/IP-address URLs/);
  });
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

  test("records a mock WhatsApp attempt only after explicit consent", async () => {
    const leadResponse = await request(app).post(`/api/audits/${auditId}/lead`).send({
      leadName: "Mock Test Lead", phone: "1234567890", email: "mock@example.com",
      street: "123 Test Street", city: "Hyderabad", state: "TS", country: "IN",
      postalCode: "500001", whatsappOptIn: true,
    });
    expect(leadResponse.status).toBe(201);
    const sendResponse = await request(app).post(`/api/audits/${auditId}/lead/${leadResponse.body.leadId}/send-whatsapp`);
    expect(sendResponse.status).toBe(200);
    expect(sendResponse.body.mode).toBe("mock");
    expect(sendResponse.body.message).toMatch(/No real message was sent/);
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
