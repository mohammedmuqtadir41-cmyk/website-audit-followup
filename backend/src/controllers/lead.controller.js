const db = require("../config/database");

const createLeadFollowup = (req, res) => {
  try {
    const auditId = Number(req.params.id);
    const { leadName, phone, whatsappOptIn } = req.body;

    if (!Number.isInteger(auditId) || auditId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid audit ID",
      });
    }

    if (!leadName || !phone) {
      return res.status(400).json({
        success: false,
        message: "Lead name and phone are required",
      });
    }

    if (whatsappOptIn !== true) {
      return res.status(400).json({
        success: false,
        message: "WhatsApp consent is required",
      });
    }

    const audit = db
      .prepare("SELECT id FROM audits WHERE id = ?")
      .get(auditId);

    if (!audit) {
      return res.status(404).json({
        success: false,
        message: "Audit not found",
      });
    }

    const result = db.prepare(`
      INSERT INTO lead_followups
      (audit_id, lead_name, phone, whatsapp_opt_in, consent_at)
      VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP)
    `).run(auditId, leadName.trim(), phone.trim());

    res.status(201).json({
      success: true,
      message: "Lead details and WhatsApp consent saved",
      leadId: result.lastInsertRowid,
    });
  } catch (error) {
    console.error("Lead save error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to save lead details",
    });
  }
};

module.exports = { createLeadFollowup };