const express = require("express");
const router = express.Router();

const {
  sendWhatsAppMessage,
  verifyWhatsAppWebhook,
  receiveWhatsAppWebhook,
  verifyWhatsAppSignature
} = require("../controllers/whatsapp.controller");

// Meta Webhook Verification
router.get("/webhook", verifyWhatsAppWebhook);
router.post(
  "/webhook",
  verifyWhatsAppSignature,
  receiveWhatsAppWebhook
);

// Existing WhatsApp Message Route
router.post("/:auditId/lead/:leadId/send-whatsapp", sendWhatsAppMessage);

module.exports = router;
