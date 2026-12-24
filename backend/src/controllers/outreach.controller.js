const db = require("../config/database");

const generateOutreachDrafts = (req, res) => {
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
      SELECT id, website_url, final_url, title, status_code, meta_description, canonical_url, first_h1, og_title, og_description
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

    const website = audit.final_url;
    const missing = [
      ["page title", audit.title], ["meta description", audit.meta_description],
      ["canonical URL", audit.canonical_url], ["H1 heading", audit.first_h1],
      ["Open Graph title", audit.og_title], ["Open Graph description", audit.og_description],
    ].filter(([, value]) => !value).map(([label]) => label);
    const finding = `The page returned HTTP ${audit.status_code}. ` + (missing.length
      ? `Not found: ${missing.join(", ")}.`
      : "All six checked metadata fields were present.");

    const drafts = {
      linkedin: {
        audience: "Small business owners and website managers",
        callToAction: "Request a website audit today.",
        metric: "Number of audit enquiries received",
        message: `Is your website making the right first impression?

A website audit can help identify missing page titles, meta descriptions, headings and other important metadata.

We recently inspected ${website}. ${finding}

Want to understand what your website might be missing?

Request a website audit today!`,
      },

      whatsapp: {
        audience: "A fictional lead who opted in to WhatsApp follow-up",
        callToAction: "Reply to discuss your website audit.",
        metric: "Number of replies received",
        message: `Hello,

Thank you for your interest in our website audit service.

We have completed a basic metadata inspection of your website: ${website}
${finding}

We would be happy to discuss the findings and possible improvements.

Reply to this message if you would like to know more.

Thank you!`,
      },
    };

    res.status(200).json({
      success: true,
      auditId,
      drafts,
      message: "Outreach drafts generated successfully.",
    });
  } catch (error) {
    console.error("Outreach error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to generate outreach drafts.",
    });
  }
};

module.exports = { generateOutreachDrafts };
