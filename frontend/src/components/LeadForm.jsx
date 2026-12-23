import { useState } from "react";
import { createLeadFollowup, sendMockWhatsApp } from "../services/api";

function LeadForm({ auditId, onLeadSaved }) {
  const [leadName, setLeadName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  // Customer address
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState("");
  const [postalCode, setPostalCode] = useState("");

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

      const leadData = {
        leadName,
        phone,
        email,
        street,
        city,
        state,
        country,
        postalCode,
        whatsappOptIn,
      };

      const response = await createLeadFollowup(auditId, leadData);

      setMessage(response.data.message);
      setLeadId(response.data.leadId);

      onLeadSaved({
        leadId: response.data.leadId,
        ...leadData,
      });

      setLeadName("");
      setPhone("");
      setEmail("");
      setStreet("");
      setCity("");
      setState("");
      setCountry("");
      setPostalCode("");
      setWhatsappOptIn(false);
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
          value={leadName}
          onChange={(e) => setLeadName(e.target.value)}
          required
        />

        <label>Test Phone Number</label>
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
        />

        <label>Email Address</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label>Street Address</label>
        <input
          type="text"
          value={street}
          onChange={(e) => setStreet(e.target.value)}
          required
        />

        <label>City</label>
        <input
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          required
        />

        <label>State (2-letter code)</label>
        <input
          type="text"
          maxLength="2"
          value={state}
          onChange={(e) => setState(e.target.value.toUpperCase())}
          placeholder="e.g. TS"
          required
        />

        <label>Country (2-letter code)</label>
        <input
          type="text"
          maxLength="2"
          value={country}
          onChange={(e) => setCountry(e.target.value.toUpperCase())}
          placeholder="e.g. QA"
          required
        />

        <label>Postal Code</label>
        <input
          type="text"
          value={postalCode}
          onChange={(e) => setPostalCode(e.target.value)}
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
            {sending ? "Processing..." : "Send WhatsApp Follow-up"}
          </button>
        )}
      </form>

      {message && <p>{message}</p>}
    </div>
  );
}

export default LeadForm;
