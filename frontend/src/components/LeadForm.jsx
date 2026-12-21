import { useState } from "react";
import { createLeadFollowup, sendMockWhatsApp } from "../services/api";

function LeadForm({ auditId }) {
  const [leadName, setLeadName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [leadId, setLeadId] = useState(null);
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!whatsappOptIn) {
      setMessage("Please provide WhatsApp consent first.");
      return;
    }

    try {
      setLoading(true);

      const response = await createLeadFollowup(auditId, {
        leadName,
        phone,
        whatsappOptIn,
      });

      setMessage(response.data.message);
      setLeadName("");
      setPhone("");
      setWhatsappOptIn(false);

      //Dought
      setLeadId(response.data.leadId);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to save lead details.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSendWhatsApp = async () => {
    try {
      setSending(true);
      setMessage("");

      const response = await sendMockWhatsApp(auditId, leadId);

      setMessage(response.data.message);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to process WhatsApp attempt.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="audit-card">
      <h2>Lead Follow-up</h2>
      <p>Save fictional lead details for this website audit.</p>

      <form onSubmit={handleSubmit}>
        <label>Lead Name</label>
        <input
          type="text"
          placeholder="Enter lead name"
          value={leadName}
          onChange={(e) => setLeadName(e.target.value)}
          required
        />

        <label>Test Phone Number</label>
        <input
          type="tel"
          placeholder="Enter test phone number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
        />

        <label>
          <input
            type="checkbox"
            checked={whatsappOptIn}
            onChange={(e) => setWhatsappOptIn(e.target.checked)}
          />
          I explicitly agree to receive a WhatsApp follow-up for this audit.
        </label>

        <button type="submit" disabled={loading}>
          {loading ? "Saving..." : "Save Lead Details"}
        </button>

        {leadId && (
          <button type="button" onClick={handleSendWhatsApp} disabled={sending}>
            {sending ? "Processing..." : "Try WhatsApp Follow-up (Mock)"}
          </button>
        )}
      </form>

      {message && <p>{message}</p>}
    </div>
  );
}

export default LeadForm;
