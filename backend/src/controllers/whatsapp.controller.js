const db = require("../config/database");
const crypto = require("crypto");
const {
  sendWhatsAppMessage: sendWhatsAppCloudMessage,
} = require("../services/whatsapp.service");

const sendWhatsAppMessage = async (req, res) => {
  try {
    const auditId = Number(req.params.auditId);
    const leadId = Number(req.params.leadId);

    const lead = db
      .prepare(
        `
      SELECT * FROM lead_followups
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

    if (lead.whatsapp_opt_in !== 1) {
      return res.status(403).json({
        success: false,
        message: "WhatsApp consent is required",
      });
    }

    const whatsappMode = String(process.env.WHATSAPP_MODE || "").trim().toLowerCase();
    // Live mode is deliberately restricted to the organizer-approved test recipient.
    if (whatsappMode === "cloud") {
      const normalizePhone = (value) => String(value || "").replace(/\D/g, "");
      const approvedRecipient = process.env.WHATSAPP_TEST_RECIPIENT;
      if (!approvedRecipient || normalizePhone(lead.phone) !== normalizePhone(approvedRecipient)) {
        return res.status(403).json({ success: false, message: "Cloud mode only sends to the organizer-approved test recipient." });
      }
      try {
        const result = await sendWhatsAppCloudMessage(lead.phone, "Hello! This is a test message.");

        db.prepare(
          `
  INSERT INTO whatsapp_attempts
  (lead_id, mode, status, provider_message_id)
  VALUES (?, 'cloud', 'accepted', ?)
  `,
        ).run(leadId, result.messageId);

        db.prepare(
          `
  UPDATE lead_followups
  SET message_status = 'accepted',
      provider_message_id = ?
  WHERE id = ?
  `,
        ).run(result.messageId, leadId);

        return res.status(200).json({
          success: true,
          mode: "cloud",
          status: "accepted",
          messageId: result.messageId,
          message: "WhatsApp message accepted by Meta.",
        });
      } catch (error) {
        const category = error.code === "ETIMEDOUT" ? "timeout" : error.providerCode ? `meta_${error.providerCode}` : "provider_error";
        db.prepare(`INSERT INTO whatsapp_attempts (lead_id, mode, status, error_category) VALUES (?, 'cloud', 'failed', ?)`).run(leadId, category);
        db.prepare(`UPDATE lead_followups SET message_status = 'failed' WHERE id = ?`).run(leadId);
        console.error("WhatsApp Cloud API request failed");
        return res.status(502).json({ success: false, message: "WhatsApp provider rejected or could not process the test request." });
      }
    }

    // Mock WhatsApp mode
    if (whatsappMode !== "mock") {
      return res.status(503).json({
        success: false,
        message: whatsappMode
          ? "WhatsApp integration mode is invalid. Set WHATSAPP_MODE to mock or cloud and restart the backend."
          : "WHATSAPP_MODE is not set on the running backend. Check backend/.env and restart it.",
      });
    }

    db.prepare(
      `
      INSERT INTO whatsapp_attempts
      (lead_id, mode, status)
      VALUES (?, 'mock', 'mocked')
    `,
    ).run(leadId);

    db.prepare(
      `
      UPDATE lead_followups
      SET message_status = 'mocked'
      WHERE id = ?
    `,
    ).run(leadId);

    return res.status(200).json({
      success: true,
      mode: "mock",
      status: "mocked",
      message: "Mock WhatsApp attempt recorded. No real message was sent.",
    });
  } catch (error) {
    console.error("WhatsApp mock error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to process WhatsApp attempt",
    });
  }
};

const verifyWhatsAppWebhook = (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (mode === "subscribe" && token === verifyToken) {
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
};

const receiveWhatsAppWebhook = (req, res) => {
  try {
    const entries = req.body.entry || [];

    for (const entry of entries) {
      for (const change of entry.changes || []) {
        const statuses = change.value?.statuses || [];

        for (const statusUpdate of statuses) {
          const messageId = statusUpdate.id;
          const status = statusUpdate.status;

          const allowedStatuses = ["sent", "delivered", "read", "failed"];

          if (!allowedStatuses.includes(status)) {
            continue;
          }

          if (!messageId || !status) {
            continue;
          }

                // Status updates may be retried or arrive out of order. Never regress a state.
          const rank = { accepted: 0, sent: 1, delivered: 2, read: 3, failed: 4 };
          const existing = db.prepare("SELECT status FROM whatsapp_attempts WHERE provider_message_id = ? AND mode = 'cloud'").get(messageId);
          if (!existing) continue;
          if (existing.status === "failed" || (status !== "failed" && rank[status] < (rank[existing.status] ?? 0))) continue;
          db.prepare("UPDATE whatsapp_attempts SET status = ? WHERE provider_message_id = ? AND mode = 'cloud'").run(status, messageId);
          db.prepare("UPDATE lead_followups SET message_status = ? WHERE provider_message_id = ?").run(status, messageId);
        }
      }
    }

    return res.sendStatus(200);
  } catch (error) {
    console.error("WhatsApp Webhook Error:", error.message);

    return res.sendStatus(500);
  }
};

const verifyWhatsAppSignature = (req, res, next) => {
  try {
    const signature = req.headers["x-hub-signature-256"];
    const appSecret = process.env.WHATSAPP_APP_SECRET;

    if (!signature || !appSecret || !req.rawBody) {
      return res.status(401).json({
        success: false,
        message: "Webhook signature verification failed",
      });
    }

    const expectedSignature =
      "sha256=" +
      crypto.createHmac("sha256", appSecret).update(req.rawBody).digest("hex");

    const expectedBuffer = Buffer.from(expectedSignature);
    const receivedBuffer = Buffer.from(signature);

    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid webhook signature",
      });
    }

    next();
  } catch (error) {
    console.error("Webhook signature error:", error.message);

    return res.sendStatus(401);
  }
};

module.exports = {
  sendWhatsAppMessage,
  verifyWhatsAppWebhook,
  receiveWhatsAppWebhook,
  verifyWhatsAppSignature,
};
