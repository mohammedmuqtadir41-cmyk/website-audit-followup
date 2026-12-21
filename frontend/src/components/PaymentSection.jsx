import { useState } from "react";
import { createPayment, simulatePaymentEvent } from "../services/api";

function PaymentSection({ auditId }) {
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleCreatePayment = async () => {
    if (!auditId) {
      setMessage("Please select a valid website audit first.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const response = await createPayment(auditId);

      setPayment(response.data);
      setMessage(response.data.message);
    } catch (error) {
      setMessage(error.response?.data?.message || "Unable to create payment.");
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentEvent = async (status) => {
    try {
      setLoading(true);

      const eventId = crypto.randomUUID();

      const response = await simulatePaymentEvent(
        payment.paymentId,
        eventId,
        status,
      );

      if (response.data.result === "updated") {
        setPayment((previous) => ({
          ...previous,
          status,
        }));
      }

      setMessage(response.data.message);
    } catch (error) {
      setMessage(error.response?.data?.message || "Unable to update payment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="audit-card">
      <h2>Extended Website Audit</h2>

      <p>Get access to the extended audit service.</p>

      <h3>QAR 49.00</h3>

      {!payment && (
        <button onClick={handleCreatePayment} disabled={loading}>
          {loading ? "Creating..." : "Buy Extended Audit"}
        </button>
      )}

      {payment && (
        <div>
          <p>Payment Reference: {payment.reference}</p>

          <p>
            Amount: {payment.amount} {payment.currency}
          </p>

          <p>Payment Mode: MOCK</p>

          <p>Payment Status: {payment.status.toUpperCase()}</p>

          {payment.status === "pending" && (
            <>
              <p>Simulate a payment result for testing:</p>

              <button
                onClick={() => handlePaymentEvent("paid")}
                disabled={loading}
              >
                Simulate Successful Payment
              </button>

              <button
                onClick={() => handlePaymentEvent("failed")}
                disabled={loading}
              >
                Simulate Failed Payment
              </button>
            </>
          )}
        </div>
      )}

      {message && <p>{message}</p>}

      <p>
        <small>Demonstration only. No real payment is processed.</small>
      </p>
    </div>
  );
}

export default PaymentSection;
