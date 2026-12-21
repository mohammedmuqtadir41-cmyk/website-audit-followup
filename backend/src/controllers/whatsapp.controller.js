const db = require("../config/database");

const sendWhatsAppMessage = (req, res) => {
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

    if (process.env.WHATSAPP_MODE !== "mock") {
      return res.status(503).json({
        success: false,
        message: "Real WhatsApp integration is not configured",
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

module.exports = { sendWhatsAppMessage };
