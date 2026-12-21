import { useState } from "react";
import { createAudit } from "../services/api";
import { Search } from "lucide-react";

function AuditForm({ onAuditComplete }) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleAudit = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await createAudit(url);

      onAuditComplete(response.data);
      setUrl("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to audit this website");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="audit-form" id="audit-form" onSubmit={handleAudit}>
      <label>Enter website URL</label>

      <div className="input-group">
        <input
          type="url"
          placeholder="https://example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
        />

        <button type="submit" disabled={loading}>
          <Search size={18} />
          {loading ? "Auditing..." : "Audit Website"}
        </button>
      </div>

      {error && <p className="error-message">{error}</p>}
    </form>
  );
}

export default AuditForm;
