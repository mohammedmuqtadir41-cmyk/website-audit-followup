const express = require("express");
const router = express.Router();

const {
  createPayment,
  simulatePaymentEvent,
  verifySkipCashWebhook,
} = require("../controllers/payment.controller");

router.post("/:auditId/payment", createPayment);
router.post("/skipcash/webhook", verifySkipCashWebhook);

router.post("/payment/:paymentId/mock-event", simulatePaymentEvent);

module.exports = router;
