const express = require("express");
const router = express.Router();

const {
  generateOutreachDrafts,
} = require("../controllers/outreach.controller");

router.get("/:auditId/outreach", generateOutreachDrafts);

module.exports = router;
