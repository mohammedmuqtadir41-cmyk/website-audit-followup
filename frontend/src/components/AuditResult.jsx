import { Globe, FileText, Link, Heading, Share2 } from "lucide-react";

function AuditResults({ audit }) {
  if (!audit) {
    return (
      <div className="empty-state">
        <Globe size={45} />
        <h3>No audit selected</h3>
        <p>Enter a website URL above to inspect its metadata.</p>
      </div>
    );
  }

  const fields = [
    {
      label: "Page Title",
      value: audit.title,
      icon: FileText,
    },
    {
      label: "Meta Description",
      value: audit.metaDescription,
      icon: FileText,
    },
    {
      label: "Canonical URL",
      value: audit.canonicalUrl,
      icon: Link,
    },
    {
      label: "First H1",
      value: audit.firstH1,
      icon: Heading,
    },
    {
      label: "Open Graph Title",
      value: audit.ogTitle,
      icon: Share2,
    },
    {
      label: "Open Graph Description",
      value: audit.ogDescription,
      icon: Share2,
    },
  ];

  return (
    <section className="results-section">
      <div className="result-header">
        <div>
          <h2>Audit Results</h2>
          <p>{audit.finalUrl}</p>
        </div>

        <span className="status-badge">HTTP {audit.statusCode}</span>
      </div>

      <div className="results-grid">
        {fields.map((field) => {
          const Icon = field.icon;

          return (
            <div className="result-card" key={field.label}>
              <div className="result-card-heading">
                <Icon size={19} />
                <span>{field.label}</span>
              </div>

              <p>{field.value || "Not available"}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default AuditResults;
