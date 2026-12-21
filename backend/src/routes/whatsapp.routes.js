const express = require("express");
const router = express.Router();

const {
  sendWhatsAppMessage,
} = require("../controllers/whatsapp.controller");

router.post(
  "/:auditId/lead/:leadId/send-whatsapp",
  sendWhatsAppMessage
);

module.exports = router;