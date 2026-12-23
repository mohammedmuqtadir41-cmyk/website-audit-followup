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

    // Prepare customer name
    const nameParts = lead.lead_name.trim().split(/\s+/);

    if (nameParts.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please provide the customer's first and last name.",
      });
    }

    // SKIPCASH SANDBOX PAYMENT
    const paymentData = {
      amount,
      firstName: nameParts[0],
      lastName: nameParts.slice(1).join(" "),
      phone: lead.phone,
      email: lead.email,
      street: lead.street,
      city: lead.city,
      state: lead.state,
      country: lead.country,
      postalCode: lead.postal_code,
      transactionId: reference,
      custom1: String(auditId),
    };

    const skipcashResult = await createSkipCashPayment(paymentData);

    // Save payment in database
    const result = db
      .prepare(
        `
      INSERT INTO payments (
        audit_id,
        provider_reference,
        amount,
        currency,
        payment_mode,
        status,
        skipcash_payment_id,
        checkout_url
      ) VALUES (?, ?, ?, ?, 'skipcash', 'pending', ?, ?)
    `,
      )
      .run(
        auditId,
        reference,
        amount,
        currency,
        String(skipcashResult.id),
        skipcashResult.payUrl,
      );

    return res.status(201).json({
      success: true,
      message: "SkipCash sandbox payment created successfully.",
      paymentId: result.lastInsertRowid,
      reference,
      amount,
      currency,
      mode: "skipcash",
      status: "pending",
      checkoutUrl: skipcashResult.payUrl,
    });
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

module.exports = {
  createPayment,
  simulatePaymentEvent,
};
