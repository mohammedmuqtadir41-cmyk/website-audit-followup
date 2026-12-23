const express = require("express");
const router = express.Router();

const {
  createLeadFollowup,
} = require("../controllers/lead.controller");

router.post("/:id/lead", createLeadFollowup);

module.exports = router;