const db = require("../config/database");

const getAuditActivity = (req, res) => {
  try {
    const auditId = Number(req.params.auditId);

    if (!Number.isInteger(auditId) || auditId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid audit ID",
      });
    }

    const audit = db
      .prepare(
        `
      SELECT id, website_url, final_url, status_code, created_at
      FROM audits
      WHERE id = ?
    `,
      )
      .get(auditId);

    if (!audit) {
      return res.status(404).json({
        success: false,
        message: "Audit not found",
      });
    }

    const leads = db
      .prepare(
        `
      SELECT
        id,
        lead_name,
        phone,
        whatsapp_opt_in,
        consent_at,
        message_status,
        created_at
      FROM lead_followups
      WHERE audit_id = ?
      ORDER BY id DESC
    `,
      )
      .all(auditId);

    const whatsappAttempts = db
      .prepare(
        `
      SELECT
        wa.id,
        wa.lead_id,
        wa.mode,
        wa.status,
        wa.provider_message_id,
        wa.error_category,
        wa.created_at,
        l.lead_name
      FROM whatsapp_attempts wa
      JOIN lead_followups l ON l.id = wa.lead_id
      WHERE l.audit_id = ?
      ORDER BY wa.id DESC
    `,
      )
      .all(auditId);

    const payments = db
      .prepare(
        `
      SELECT
        id,
        provider_reference,
        amount,
        currency,
        payment_mode,
        status,
        created_at,
        updated_at
      FROM payments
      WHERE audit_id = ?
      ORDER BY id DESC
    `,
      )
      .all(auditId);

    return res.json({
      success: true,
      data: {
        audit,
        leads,
        whatsappAttempts,
        payments,
      },
    });
  } catch (error) {
    console.error("Activity history error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve activity history",
    });
  }
};

module.exports = { getAuditActivity };
