import { useEffect, useState } from "react";

import {
  LayoutDashboard,
  Globe,
  History as HistoryIcon,
  RefreshCw,
} from "lucide-react";

import AuditForm from "./components/AuditForm";
import AuditResults from "./components/AuditResult";
import History from "./components/History";
import LeadForm from "./components/LeadForm";
import PaymentSection from "./components/PaymentSection";
import ActivityDashboard from "./components/ActivityDashboard";
import OutreachDrafts from "./components/OutreachDrafts";

import { getAudits, getAuditById } from "./services/api";

import "./App.css";

function App() {
  const [audits, setAudits] = useState([]);
  const [selectedAudit, setSelectedAudit] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  // Load audit history
  const loadHistory = async () => {
    try {
      const response = await getAudits();
      setAudits(response.data);
    } catch (error) {
      console.error("History error:", error.message);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  // When a new audit is completed
  const handleAuditComplete = async (audit) => {
    await loadHistory();

    setSelectedAudit({
      ...audit.data,
      id: audit.auditId,
      auditId: audit.auditId,
    });
  };

  // Select a previous audit
  const handleSelectAudit = async (id) => {
    // try {
    //   const response = await getAuditById(id);

    //   setSelectedAudit(response.data.data);
    // } catch (error) {
    //   console.error("Unable to load audit:", error);
    // }

    //Suggested by github-copilot
    try {
      const audit = await getAuditById(id);
      setSelectedAudit(audit);
    } catch (error) {
      console.error("Unable to load audit:", error);
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <Globe size={27} />
          <h2>AuditPro</h2>
        </div>

        <nav>
          <a className="nav-item active" href="#dashboard">
            <LayoutDashboard size={19} />
            Dashboard
          </a>

          <a className="nav-item" href="#history">
            <HistoryIcon size={19} />
            Audit History
          </a>
        </nav>

        <div className="sidebar-footer">Website Audit & Lead Follow-up</div>
      </aside>

      {/* Main content */}
      <main className="main-content">
        <header className="top-header">
          <div>
            <h1>Website Audit Dashboard</h1>
            <p>Inspect your website metadata in seconds.</p>
          </div>

          <button className="refresh-button" onClick={loadHistory}>
            <RefreshCw size={17} />
            Refresh
          </button>
        </header>

        {/* Audit form */}
        <section className="audit-panel">
          <h2>Website Inspector</h2>

          <p>Enter a public website URL to inspect its metadata.</p>

          <AuditForm onAuditComplete={handleAuditComplete} />
        </section>

        {selectedAudit && <PaymentSection auditId={selectedAudit.id} />}

        {/*  All activities dashboard */}
        {selectedAudit && <ActivityDashboard auditId={selectedAudit.id} />}

        {selectedAudit && <OutreachDrafts auditId={selectedAudit.id} />}

        {/* Audit results */}
        <AuditResults audit={selectedAudit} />
        {selectedAudit && (
          <LeadForm auditId={selectedAudit.id || selectedAudit.auditId} />
        )}

        {/* History */}
        <div id="history">
          {loadingHistory ? (
            <p>Loading audit history...</p>
          ) : (
            <History audits={audits} onSelect={handleSelectAudit} />
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
