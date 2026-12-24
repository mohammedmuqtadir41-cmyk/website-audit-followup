const crypto = require("crypto");
const db = require("../config/database");
const { createSkipCashPayment } = require("../services/skipcash.service");

const createPayment = async (req, res) => {
  try {
    const auditId = Number(req.params.auditId);
    const leadId = Number(req.body.leadId);

    // Validate IDs
    if (!Number.isInteger(auditId) || auditId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid audit ID",
      });
    }

    if (!Number.isInteger(leadId) || leadId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid lead ID",
      });
    }

    // Check audit
    const audit = db.prepare("SELECT id FROM audits WHERE id = ?").get(auditId);

    if (!audit) {
      return res.status(404).json({
        success: false,
        message: "Audit not found",
      });
    }

    // Retrieve lead details
    const lead = db
      .prepare(
        `
        SELECT *
        FROM lead_followups
        WHERE id = ? AND audit_id = ?
      `,
      )
      .get(leadId, auditId);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found for this audit",
      });
    }

    const reference = crypto.randomUUID();
    const amount = process.env.SKIPCASH_AMOUNT || "49.00";
    const currency = process.env.SKIPCASH_CURRENCY || "QAR";

    // MOCK PAYMENT MODE
    if (process.env.SKIPCASH_MODE === "mock") {
      const result = db
        .prepare(
          `
        INSERT INTO payments (
          audit_id,
          provider_reference,
          amount,
          currency,
          payment_mode,
          status
        ) VALUES (?, ?, ?, ?, 'mock', 'pending')
      `,
        )
        .run(auditId, reference, amount, currency);

      return res.status(201).json({
        success: true,
        message: "Mock payment created. No real payment was made.",
        paymentId: result.lastInsertRowid,
        reference,
        amount,
        currency,
        mode: "mock",
        status: "pending",
      });
    }

    if (process.env.SKIPCASH_MODE !== "skipcash") {
      return res.status(503).json({ success: false, message: "SkipCash mode is invalid. Use mock unless sandbox credentials and configuration are ready." });
    }

    // Prepare customer name
    const nameParts = lead.lead_name.trim().split(/\s+/);

    if (nameParts.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please provide the customer's first and last name.",
      });
    }

    // Persist the pending order before contacting the provider, so a callback can be reconciled.
    const localPayment = db.prepare(`INSERT INTO payments (audit_id, provider_reference, amount, currency, payment_mode, status) VALUES (?, ?, ?, ?, 'skipcash', 'pending')`).run(auditId, reference, amount, currency);
    const paymentData = {
      amount, firstName: nameParts[0], lastName: nameParts.slice(1).join(" "),
      phone: lead.phone, email: lead.email, street: lead.street, city: lead.city,
      state: lead.state, country: lead.country, postalCode: lead.postal_code,
      transactionId: reference, custom1: String(auditId),
    };

    try {
      const skipcashResult = await createSkipCashPayment(paymentData);
      db.prepare("UPDATE payments SET skipcash_payment_id = ?, checkout_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(String(skipcashResult.id), skipcashResult.payUrl, localPayment.lastInsertRowid);
      return res.status(201).json({
        success: true, message: "SkipCash sandbox payment created. Payment remains pending until provider verification.",
        paymentId: localPayment.lastInsertRowid, reference, amount, currency,
        mode: "skipcash", status: "pending", checkoutUrl: skipcashResult.payUrl,
      });
    } catch (providerError) {
      // No HTTP response means the outcome is unknown, so the order stays pending.
      if (!providerError.isAxiosError || providerError.response) {
        db.prepare("UPDATE payments SET status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'").run(localPayment.lastInsertRowid);
      }
      throw providerError;
    }
  } catch (error) {
    console.error("Payment creation error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to create payment. Please try again.",
    });
  }
};

const simulatePaymentEvent = (req, res) => {
  try {
    const paymentId = Number(req.params.paymentId);
    const { eventId, status } = req.body;

    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID",
      });
    }

    if (process.env.SKIPCASH_MODE !== "mock") {
      return res.status(403).json({
        success: false,
        message: "Simulation is disabled",
      });
    }

    if (!eventId || !["paid", "failed"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Valid event ID and payment status are required",
      });
    }

    const payment = db
      .prepare(
        `
      SELECT * FROM payments WHERE id = ?
    `,
      )
      .get(paymentId);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }
    if (payment.payment_mode !== "mock") {
      return res.status(403).json({ success: false, message: "Mock events can only update mock payments." });
    }

    const processEvent = db.transaction(() => {
      const existingEvent = db
        .prepare(
          `
        SELECT id FROM payment_events WHERE event_id = ?
      `,
        )
        .get(eventId);

      if (existingEvent) {
        return "duplicate";
      }

      db.prepare(
        `
        INSERT INTO payment_events
        (payment_id, event_id, event_status)
        VALUES (?, ?, ?)
      `,
      ).run(paymentId, eventId, status);

      if (payment.status !== "pending") {
        return "already_processed";
      }

      db.prepare(
        `
        UPDATE payments
        SET status = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'pending'
      `,
      ).run(status, paymentId);

      return "updated";
    });

    const result = processEvent();

    res.json({
      success: true,
      result,
      message:
        result === "duplicate"
          ? "Duplicate event ignored"
          : result === "already_processed"
            ? "Payment was already processed"
            : "Simulated payment status updated",
    });
  } catch (error) {
    console.error("Payment event error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to process payment event",
    });
  }
};


const verifySkipCashWebhook = (req, res) => {
  try {
    if (process.env.SKIPCASH_MODE !== "skipcash") return res.sendStatus(503);
    const webhookKey = process.env.SKIPCASH_WEBHOOK_KEY;
    const received = req.get("authorization");
    // SkipCash sends PascalCase keys (PaymentId, StatusId, ...).
    const body = req.body || {};
    const event = {
      paymentId: body.PaymentId, amount: body.Amount, statusId: body.StatusId,
      transactionId: body.TransactionId, custom1: body.Custom1, visaId: body.VisaId,
    };
    if (!webhookKey || !received || !event.paymentId || event.statusId === undefined || event.amount === undefined) return res.sendStatus(401);

    // SkipCash Integration Manual v1.4: ordered non-empty fields, HMAC-SHA256, Base64.
    const ordered = [
      ["PaymentId", event.paymentId], ["Amount", event.amount], ["StatusId", event.statusId],
      ["TransactionId", event.transactionId], ["Custom1", event.custom1], ["VisaId", event.visaId],
    ].filter(([, value]) => value !== undefined && value !== null && value !== "")
      .map(([key, value]) => `${key}=${value}`).join(",");
    const expected = crypto.createHmac("sha256", webhookKey).update(ordered, "utf8").digest("base64");
    const expectedBuffer = Buffer.from(expected);
    const receivedBuffer = Buffer.from(received);
    if (expectedBuffer.length !== receivedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)) return res.sendStatus(401);

    // Fall back to our own reference if the create call timed out before we stored theirs.
    const payment = db.prepare("SELECT * FROM payments WHERE payment_mode = 'skipcash' AND (skipcash_payment_id = ? OR (skipcash_payment_id IS NULL AND provider_reference = ?))").get(String(event.paymentId), String(event.transactionId || ""));
    if (!payment) return res.sendStatus(404); // Ask provider to retry while payment reference is not yet reconciled.
    if (!Number.isFinite(Number(event.amount)) || Math.round(Number(payment.amount) * 100) !== Math.round(Number(event.amount) * 100)) return res.sendStatus(400);
    if (event.transactionId && String(event.transactionId) !== String(payment.provider_reference)) return res.sendStatus(400);

    const eventId = `skipcash:${event.paymentId}:${event.statusId}:${event.transactionId || ""}:${event.amount}`;
    const nextStatus = Number(event.statusId) === 2 ? "paid" : [3, 4, 5].includes(Number(event.statusId)) ? "failed" : "pending";
    const processEvent = db.transaction(() => {
      if (db.prepare("SELECT id FROM payment_events WHERE event_id = ?").get(eventId)) return "duplicate";
      db.prepare("INSERT INTO payment_events (payment_id, event_id, event_status) VALUES (?, ?, ?)").run(payment.id, eventId, String(event.statusId));
      if (payment.status !== "pending" || nextStatus === "pending") return "ignored";
      db.prepare("UPDATE payments SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'").run(nextStatus, payment.id);
      return "updated";
    });
    processEvent();
    return res.sendStatus(200);
  } catch {
    return res.sendStatus(500);
  }
};

module.exports = {
  createPayment,
  simulatePaymentEvent,
  verifySkipCashWebhook,
};
