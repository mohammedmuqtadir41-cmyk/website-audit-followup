function History({ audits, onSelect }) {
  return (
    <section className="history-section">
      <h2>Recent Audits</h2>

      {audits.length === 0 ? (
        <p>No previous audits found.</p>
      ) : (
        <div className="history-list">
          {audits.map((audit) => (
            <button
              className="history-item"
              key={audit.id}
              onClick={() => onSelect(audit.id)}
            >
              <div>
                <strong>{audit.title || "Untitled Website"}</strong>

                <p>{audit.website_url}</p>
              </div>

              <span>HTTP {audit.status_code}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export default History;
