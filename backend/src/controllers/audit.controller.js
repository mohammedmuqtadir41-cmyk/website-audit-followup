const dbModule = require("../config/database");

const db = dbModule.default ?? dbModule;

console.log("Database diagnostic:", {
  type: typeof db,
  constructor: db?.constructor?.name,
  hasPrepare: typeof db?.prepare === "function",
  keys: Object.keys(db || {}),
});

const { auditWebsite } = require("../services/website.service");

// Create a new audit and save it
async function createAudit(req, res) {
  try {
    const { url } = req.body;

    if (!url || typeof url !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide a website URL",
      });
    }

    let parsedUrl;

    try {
      parsedUrl = new URL(url);
    } catch {
      return res.status(400).json({
        success: false,
        message: "Invalid URL",
      });
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return res.status(400).json({
        success: false,
        message: "Only HTTP and HTTPS are allowed",
      });
    }

    // Step 1: Audit the website
    const result = await auditWebsite(parsedUrl.toString());

    // Step 2: Insert results into SQLite
    const statement = db.prepare(`
      INSERT INTO audits (
        website_url,
        final_url,
        status_code,
        title,
        meta_description,
        canonical_url,
        first_h1,
        og_title,
        og_description
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const savedAudit = statement.run(
      parsedUrl.toString(),
      result.finalUrl,
      result.statusCode,
      result.title,
      result.metaDescription,
      result.canonicalUrl,
      result.firstH1,
      result.ogTitle,
      result.ogDescription,
    );

    // Step 3: Return saved audit
    res.status(201).json({
      success: true,
      message: "Website audit saved successfully",
      auditId: savedAudit.lastInsertRowid,
      data: result,
    });
  } catch (error) {
    console.error("Create audit error:", error.message);

    res.status(400).json({
      success: false,
      message: "Unable to complete website audit",
    });
  }
}

// Get all saved audits
function getAllAudits(req, res) {
  try {
    const audits = db
      .prepare(
        `
      SELECT * FROM audits
      ORDER BY id DESC
    `,
      )
      .all();

    res.json({
      success: true,
      count: audits.length,
      data: audits,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to retrieve audit history",
    });
  }
}

// Get one audit by ID
function getAuditById(req, res) {
  try {
    const audit = db
      .prepare(
        `
      SELECT * FROM audits WHERE id = ?
    `,
      )
      .get(req.params.id);

    if (!audit) {
      return res.status(404).json({
        success: false,
        message: "Audit not found",
      });
    }

    res.json({
      success: true,
      data: audit,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to retrieve audit",
    });
  }
}

module.exports = {
  createAudit,
  getAllAudits,
  getAuditById,
};
