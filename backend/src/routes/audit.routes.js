const express = require("express");
const router = express.Router();

const {
  createAudit,
  getAllAudits,
  getAuditById
} = require("../controllers/audit.controller");

// Create and save website audit
router.post("/", createAudit);

// Get all audit history
router.get("/", getAllAudits);

// Get one audit by ID
router.get("/:id", getAuditById);

module.exports = router;