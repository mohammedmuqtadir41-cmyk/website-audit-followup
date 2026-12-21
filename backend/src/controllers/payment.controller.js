const crypto = require("crypto");
const db = require("../config/database");

const createPayment = (req, res) => {
  try {
    const auditId = Number(req.params.auditId);

    if (!Number.isInteger(auditId) || auditId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid audit ID",
      });
    }

    const audit = db.prepare("SELECT id FROM audits WHERE id = ?").get(auditId);

    if (!audit) {
      return res.status(404).json({
        success: false,
        message: "Audit not found",
      });
    }

    if (process.env.SKIPCASH_MODE !== "mock") {
      return res.status(503).json({
        success: false,
        message: "SkipCash credentials are not configured",
      });
    }

    const reference = crypto.randomUUID();

    const amount = process.env.SKIPCASH_AMOUNT || "49.00";
    const currency = process.env.SKIPCASH_CURRENCY || "QAR";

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
      )
      VALUES (?, ?, ?, ?, 'mock', 'pending')
    `,
      )
      .run(auditId, reference, amount, currency);

    res.status(201).json({
      success: true,
      message: "Simulated payment created. No real payment was made.",
      paymentId: result.lastInsertRowid,
      reference,
      amount,
      currency,
      mode: "mock",
      status: "pending",
    });
  } catch (error) {
    console.error("Payment creation error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to create payment",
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
