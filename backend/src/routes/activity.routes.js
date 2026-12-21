const express = require("express");
const router = express.Router();

const { getAuditActivity } = require("../controllers/activity.controller");

router.get("/:auditId/activity", getAuditActivity);

module.exports = router;
