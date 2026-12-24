import { useEffect, useState } from "react";
import { getAuditActivity } from "../services/api";

function ActivityDashboard({ auditId }) {
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!auditId) return;

    const loadActivity = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await getAuditActivity(auditId);

        setActivity(response.data.data);
      } catch (err) {
        setError(
          err.response?.data?.message || "Unable to load activity history.",
        );
      } finally {
        setLoading(false);
      }
    };

    loadActivity();
  }, [auditId]);

  if (loading) return <p>Loading activity history...</p>;

  if (error) return <p>{error}</p>;

  if (!activity) return null;

  const { leads, whatsappAttempts, payments } = activity;

  return (
    <div className="audit-card">
      <h2>Activity Dashboard</h2>

      <div className="activity-summary">
        <div>
          <h3>{leads.length}</h3>
          <p>Saved Leads</p>
        </div>

        <div>
          <h3>{whatsappAttempts.length}</h3>
          <p>WhatsApp Attempts</p>
        </div>

        <div>
          <h3>{payments.length}</h3>
          <p>Payments</p>
        </div>
      </div>

      <h3>Lead History</h3>

      {leads.length === 0 ? (
        <p>No leads saved yet.</p>
      ) : (
        leads.map((lead) => (
          <div className="activity-item" key={lead.id}>
            <strong>{lead.lead_name}</strong>
            <p>Phone: {lead.phone}</p>
            <p>WhatsApp Consent: {lead.whatsapp_opt_in ? "Yes" : "No"}</p>
            {lead.consent_at && <p>Consent recorded (UTC): {lead.consent_at}</p>}
            <p>Message Status: {lead.message_status}</p>
            <small>{lead.created_at}</small>
          </div>
        ))
      )}

      <h3>WhatsApp History</h3>

      {whatsappAttempts.length === 0 ? (
        <p>No WhatsApp attempts yet.</p>
      ) : (
        whatsappAttempts.map((item) => (
          <div className="activity-item" key={item.id}>
            <strong>{item.lead_name}</strong>
            <p>Mode: {item.mode.toUpperCase()}</p>
            <p>Status: {item.status.toUpperCase()}</p>
            {item.provider_message_id && <p>Provider message ID: {item.provider_message_id}</p>}
            {item.error_category && <p>Failure: {item.error_category}</p>}
            <small>{item.created_at}</small>
          </div>
        ))
      )}

      <h3>Payment History</h3>

      {payments.length === 0 ? (
        <p>No payments created yet.</p>
      ) : (
        payments.map((payment) => (
          <div className="activity-item" key={payment.id}>
            <strong>
              {payment.amount} {payment.currency}
            </strong>
            <p>Reference: {payment.provider_reference}</p>
            <p>Mode: {payment.payment_mode.toUpperCase()}</p>
            <p>Status: {payment.status.toUpperCase()}</p>
            <small>{payment.created_at}</small>
          </div>
        ))
      )}
    </div>
  );
}

export default ActivityDashboard;
