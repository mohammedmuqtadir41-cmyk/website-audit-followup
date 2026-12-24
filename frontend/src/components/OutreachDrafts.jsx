import { useState } from "react";
import { getOutreachDrafts } from "../services/api";

function OutreachDrafts({ auditId }) {
  const [drafts, setDrafts] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGenerate = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getOutreachDrafts(auditId);

      setDrafts(response.data.drafts);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to generate drafts.");
    } finally {
      setLoading(false);
    }
  };

  const copyDraft = async (message) => {
    try {
      await navigator.clipboard.writeText(message);
      alert("Draft copied successfully!");
    } catch {
      alert("Unable to copy. Please select and copy the text.");
    }
  };

  return (
    <div className="audit-card">
      <h2>Outreach Draft Generator</h2>

      <p>Generate promotional messages for your website audit service.</p>

      <button onClick={handleGenerate} disabled={loading || !auditId}>
        {loading ? "Generating..." : "Generate Outreach Drafts"}
      </button>

      {error && <p>{error}</p>}

      {drafts && (
        <>
          <div className="activity-item">
            <h3>LinkedIn Promotional Post</h3>

            <p>
              <strong>Audience:</strong> {drafts.linkedin.audience}
            </p>

            <p>
              <strong>CTA:</strong> {drafts.linkedin.callToAction}
            </p>

            <p>
              <strong>Metric:</strong> {drafts.linkedin.metric}
            </p>

            <textarea rows={9} aria-label="linkedin draft" value={drafts.linkedin.message} onChange={(e) => setDrafts({ ...drafts, linkedin: { ...drafts.linkedin, message: e.target.value } })} />

            <button onClick={() => copyDraft(drafts.linkedin.message)}>
              Copy LinkedIn Draft
            </button>
          </div>

          <div className="activity-item">
            <h3>WhatsApp Follow-up Draft</h3>

            <p>
              <strong>Audience:</strong> {drafts.whatsapp.audience}
            </p>

            <p>
              <strong>CTA:</strong> {drafts.whatsapp.callToAction}
            </p>

            <p>
              <strong>Metric:</strong> {drafts.whatsapp.metric}
            </p>

            <textarea rows={9} aria-label="whatsapp draft" value={drafts.whatsapp.message} onChange={(e) => setDrafts({ ...drafts, whatsapp: { ...drafts.whatsapp, message: e.target.value } })} />

            <button onClick={() => copyDraft(drafts.whatsapp.message)}>
              Copy WhatsApp Draft
            </button>
          </div>

          <p>
            <strong>Note:</strong> These are drafts only. No messages have been
            sent.
          </p>
        </>
      )}
    </div>
  );
}

export default OutreachDrafts;
