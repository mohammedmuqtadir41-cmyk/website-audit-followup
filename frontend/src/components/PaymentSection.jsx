
import { useState } from "react";
import { createPayment, simulatePaymentEvent } from "../services/api";

function PaymentSection({ auditId, lead }) {
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleCreatePayment = async () => {
    if (!auditId) {
      setMessage("Please select a valid website audit first.");
      return;
    }

    if (!lead?.leadId) {
      setMessage("Please register lead details before creating a payment.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const response = await createPayment(auditId, lead.leadId);

      setPayment(response.data);
      setMessage(response.data.message || "Payment created successfully.");
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to create payment."
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentEvent = async (status) => {
    if (!payment?.paymentId || loading) return;

    try {
      setLoading(true);
      setMessage("");

      // randomUUID is missing over plain http on a phone.
      const eventId = crypto.randomUUID?.() ?? `evt-${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const response = await simulatePaymentEvent(
        payment.paymentId,
        eventId,
        status
      );

      if (response.data.result === "updated") {
        setPayment((previous) => ({
          ...previous,
          status,
        }));
      }

      setMessage(response.data.message || "Payment event processed.");
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to update payment."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="audit-card">
      <h2>Extended Website Audit</h2>

      <p>Get access to the extended audit service.</p>

      <h3>QAR 49.00</h3>

      {lead && (
        <div>
          <p>Customer: {lead.leadName}</p>
          <p>Email: {lead.email}</p>
          <p>Phone: {lead.phone}</p>
        </div>
      )}

      {!payment && (
        <button
          type="button"
          onClick={handleCreatePayment}
          disabled={loading || !lead?.leadId}
        >
          {loading ? "Creating..." : "Buy Extended Audit"}
        </button>
      )}

      {payment && (
        <div>
          <p>Payment Reference: {payment.reference}</p>

          <p>
            Amount: {payment.amount} {payment.currency}
          </p>

          <p>
            Payment Mode: {(payment.mode || "mock").toUpperCase()}
          </p>

          {payment.mode === "skipcash" && payment.checkoutUrl && (
            <p>
              <a
                href={payment.checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Continue to SkipCash Checkout
              </a>
            </p>
          )}

          <p>
            Payment Status: {(payment.status || "pending").toUpperCase()}
          </p>

          {payment.mode === "mock" && payment.status === "pending" && (
            <div>
              <p>Mock mode: simulate a payment result for testing only.</p>

              <button
                type="button"
                onClick={() => handlePaymentEvent("paid")}
                disabled={loading}
              >
                Simulate Successful Payment
              </button>

              <button
                type="button"
                onClick={() => handlePaymentEvent("failed")}
                disabled={loading}
              >
                Simulate Failed Payment
              </button>
            </div>
          )}
        </div>
      )}

      {message && <p role="status">{message}</p>}

      <p>
        <small>
          Demonstration only. Mock results are simulated and do not represent
          a real payment or verified provider confirmation.
        </small>
      </p>
    </div>
  );
}

export default PaymentSection;
