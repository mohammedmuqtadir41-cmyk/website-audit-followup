const db = require("../config/database");

const createLeadFollowup = (req, res) => {
  try {
    const auditId = Number(req.params.id);

    const {
      leadName,
      phone,
      email,
      street,
      city,
      state,
      country,
      postalCode,
      whatsappOptIn,
    } = req.body;

    if (!Number.isInteger(auditId) || auditId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid audit ID",
      });
    }

    if (whatsappOptIn !== true) {
      return res.status(400).json({
        success: false,
        message: "WhatsApp consent is required",
      });
    }

    if (
      !leadName ||
      !phone ||
      !email ||
      !street ||
      !city ||
      !state ||
      !country ||
      !postalCode
    ) {
      return res.status(400).json({
        success: false,
        message: "All customer details are required",
      });
    }

    if ([leadName, phone, email, street, city, state, country, postalCode].some((v) => typeof v !== "string" || !v.trim())) {
      return res.status(400).json({ success: false, message: "Customer details must be text" });
    }
    if (!/^\+?[\d\s()-]{8,20}$/.test(phone.trim())) {
      return res.status(400).json({ success: false, message: "Enter a test phone number with its country code" });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email",
      });
    }

    if (state.trim().length !== 2 || country.trim().length !== 2) {
      return res.status(400).json({
        success: false,
        message: "State and country must use two-letter codes",
      });
    }

    const audit = db.prepare("SELECT id FROM audits WHERE id = ?").get(auditId);

    if (!audit) {
      return res.status(404).json({
        success: false,
        message: "Audit not found",
      });
    }

    const result = db
      .prepare(
        `
        INSERT INTO lead_followups (
          audit_id,
          lead_name,
          phone,
          email,
          street,
          city,
          state,
          country,
          postal_code,
          whatsapp_opt_in,
          consent_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
        `,
      )
      .run(
        auditId,
        leadName.trim(),
        phone.trim(),
        email.trim(),
        street.trim(),
        city.trim(),
        state.trim().toUpperCase(),
        country.trim().toUpperCase(),
        postalCode.trim(),
      );

    res.status(201).json({
      success: true,
      message: "Lead and customer address details saved",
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
