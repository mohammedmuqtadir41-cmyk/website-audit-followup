const express = require("express");
const router = express.Router();

const {
  createPayment,
  simulatePaymentEvent,
} = require("../controllers/payment.controller");

router.post("/:auditId/payment", createPayment);

router.post("/payment/:paymentId/mock-event", simulatePaymentEvent);

module.exports = router;
