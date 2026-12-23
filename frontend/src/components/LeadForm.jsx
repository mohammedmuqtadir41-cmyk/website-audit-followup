import { useState } from "react";
import { createLeadFollowup, sendWhatsAppMessage } from "../services/api";

function LeadForm({ auditId, onLeadSaved }) {
  const [leadName, setLeadName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState("");
  const [postalCode, setPostalCode] = useState("");

  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [savedLeadOptIn, setSavedLeadOptIn] = useState(false);
  const [savedLeadPhone, setSavedLeadPhone] = useState("");
  const [savedLeadName, setSavedLeadName] = useState("");
  const [leadId, setLeadId] = useState(null);

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!auditId) {
      setMessage("Please select a website audit first.");
      return;
    }

    if (!whatsappOptIn) {
      setMessage("Please provide WhatsApp consent first.");
      return;
    }

    try {
      setLoading(true);
      setLeadId(null);
      setSavedLeadOptIn(false);
      setSavedLeadPhone("");
      setSavedLeadName("");

      const leadData = {
        leadName: leadName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        street: street.trim(),
        city: city.trim(),
        state: state.trim().toUpperCase(),
        country: country.trim().toUpperCase(),
        postalCode: postalCode.trim(),
        whatsappOptIn: true,
      };

      const response = await createLeadFollowup(auditId, leadData);
      const savedLeadId = response.data.leadId;

      if (!savedLeadId) {
        throw new Error("The server did not return a lead ID.");
      }

      setLeadId(savedLeadId);
      setSavedLeadPhone(leadData.phone);
      setSavedLeadName(leadData.leadName);
      setSavedLeadOptIn(true);

      setMessage(response.data.message || "Lead details saved successfully.");

      if (onLeadSaved) {
        onLeadSaved({
          leadId: savedLeadId,
          ...leadData,
        });
      }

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
        error.response?.data?.message ||
          error.message ||
          "Unable to save lead details.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSendWhatsApp = async () => {
    if (!auditId || !leadId || !savedLeadOptIn) {
      setMessage("Save a lead with WhatsApp consent first.");
      return;
    }

    try {
      setSending(true);
      setMessage("");

      const response = await sendWhatsAppMessage(auditId, leadId);

      setMessage(
        response.data.message ||
          `WhatsApp attempt status: ${response.data.status || "processed"}.`,
      );
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Unable to process the WhatsApp attempt.",
      );
    } finally {
      setSending(false);
    }
  };

  const handleOpenWhatsApp = () => {
    if (!leadId || !savedLeadOptIn || !savedLeadPhone) {
      setMessage("Save a lead with WhatsApp consent first.");
      return;
    }

    const recipient = savedLeadPhone.replace(/\D/g, "");

    if (recipient.length < 8 || recipient.length > 15) {
      setMessage("Enter a valid phone number with its country code.");
      return;
    }

    const text = `Hello ${savedLeadName || "there"}! Following up on your website audit.`;
    const url = `https://wa.me/${recipient}?text=${encodeURIComponent(text)}`;

    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="audit-card">
      <h2>Lead Follow-up</h2>

      <p>Save fictional lead details for this website audit.</p>

      <form onSubmit={handleSubmit}>
        <label htmlFor="leadName">Lead Name</label>
        <input
          id="leadName"
          type="text"
          value={leadName}
          onChange={(e) => setLeadName(e.target.value)}
          required
        />

        <label htmlFor="phone">Test Phone Number</label>
        <input
          id="phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Include country code, e.g. 919876543210"
          required
        />

        <label htmlFor="email">Email Address</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label htmlFor="street">Street Address</label>
        <input
          id="street"
          type="text"
          value={street}
          onChange={(e) => setStreet(e.target.value)}
          required
        />

        <label htmlFor="city">City</label>
        <input
          id="city"
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          required
        />

        <label htmlFor="state">State (2-letter code)</label>
        <input
          id="state"
          type="text"
          maxLength={2}
          value={state}
          onChange={(e) => setState(e.target.value.toUpperCase())}
          placeholder="e.g. TS"
          required
        />

        <label htmlFor="country">Country (2-letter code)</label>
        <input
          id="country"
          type="text"
          maxLength={2}
          value={country}
          onChange={(e) => setCountry(e.target.value.toUpperCase())}
          placeholder="e.g. IN"
          required
        />

        <label htmlFor="postalCode">Postal Code</label>
        <input
          id="postalCode"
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
            required
          />
          I explicitly agree to receive a WhatsApp follow-up for this audit.
        </label>

        <button type="submit" disabled={loading || sending}>
          {loading ? "Saving..." : "Save Lead Details"}
        </button>
      </form>

      {leadId && (
        <div className="lead-actions">
          <button
            type="button"
            className="lead-action-button"
            onClick={handleSendWhatsApp}
            disabled={sending || loading || !savedLeadOptIn}
          >
            {sending ? "Processing..." : "Send via Cloud API / Mock"}
          </button>

          <button
            type="button"
            className="lead-action-button lead-action-secondary"
            onClick={handleOpenWhatsApp}
            disabled={sending || loading || !savedLeadOptIn}
          >
            Open WhatsApp with Message
          </button>
        </div>
      )}

      {message && <p role="status">{message}</p>}
    </div>
  );
}

export default LeadForm;
