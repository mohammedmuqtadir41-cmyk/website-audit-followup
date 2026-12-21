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
      SELECT id, website_url, final_url, title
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

    const drafts = {
      linkedin: {
        audience: "Small business owners and website managers",
        callToAction: "Request a website audit today.",
        metric: "Number of audit enquiries received",
        message: `Is your website making the right first impression?

A website audit can help identify missing page titles, meta descriptions, headings and other important metadata.

We recently inspected a website: ${website}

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
