import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Globe,
  History as HistoryIcon,
  Activity,
  CreditCard,
  Search,
  UserRound,
  Send,
  RefreshCw,
  Sparkles,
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
  const [savedLead, setSavedLead] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Load history on initial mount without calling a state-updating
  // function directly inside the effect.
  useEffect(() => {
    let cancelled = false;

    getAudits()
      .then((response) => {
        if (!cancelled) {
          setAudits(Array.isArray(response.data) ? response.data : []);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("History error:", error.message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingHistory(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Refresh history when requested by the user or after an audit.
  const loadHistory = async () => {
    setRefreshing(true);

    try {
      const response = await getAudits();
      setAudits(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error("History error:", error.message);
    } finally {
      setLoadingHistory(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    await loadHistory();
  };

  const handleAuditComplete = async (audit) => {
    await loadHistory();

    const seoData = audit?.data?.data ?? audit?.data ?? audit;

    const auditId =
      audit?.auditId ??
      audit?.data?.auditId ??
      seoData?.auditId ??
      seoData?.id;

    setSelectedAudit({
      ...seoData,
      id: auditId,
      auditId,
    });

    setTimeout(() => {
      document
        .getElementById("audit-results")
        ?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  const handleSelectAudit = async (id) => {
    try {
      const audit = await getAuditById(id);
      setSelectedAudit(audit);

      window.location.hash = "audit-results";

      setTimeout(() => {
        document
          .getElementById("audit-results")
          ?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } catch (error) {
      console.error("Unable to load audit:", error);
    }
  };


  const navigation = [
    { label: "Overview", icon: LayoutDashboard, href: "#dashboard" },
    { label: "Audit results", icon: Search, href: "#audit-results" },
    { label: "Activity", icon: Activity, href: "#activity" },
    { label: "Payments", icon: CreditCard, href: "#payment" },
    { label: "Lead follow-up", icon: UserRound, href: "#lead-follow-up" },
    { label: "Outreach drafts", icon: Send, href: "#outreach" },
    { label: "Audit history", icon: HistoryIcon, href: "#history" },
  ];

  return (
    <div className="app-container">
      <aside className="sidebar">
        <a className="brand" href="#dashboard">
          <span className="brand-icon">
            <Globe size={23} />
          </span>
          <span>
            <strong>SignalSite</strong>
            <small>WEB INTELLIGENCE</small>
          </span>
        </a>

        <div className="nav-caption">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map(({ label, icon: Icon, href }, index) => (
            <a
              className={`nav-item ${index === 0 ? "active" : ""}`}
              href={href}
              key={label}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
            </a>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <Sparkles size={19} />
            <strong>Make every visit count.</strong>
            <p>Turn website insights into better follow-ups.</p>
          </div>

          <div className="sidebar-footer">
            <span className="online-dot" />
            Local workspace
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="top-header">
          <div className="header-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              YOUR DIGITAL WORKSPACE
            </div>
            <h1>Website intelligence</h1>
            <p>
              Audit websites, understand the results, and manage lead follow-ups
              in one place.
            </p>
          </div>

          <button
            className="refresh-button"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={16} className={refreshing ? "spin-icon" : ""} />
            {refreshing ? "Refreshing..." : "Refresh data"}
          </button>
        </header>

        <section className="welcome-strip">
          <div className="welcome-symbol">
            <Sparkles size={22} />
          </div>
          <div>
            <strong>Your next insight starts here.</strong>
            <p>
              Enter a public website URL below to inspect its essential
              metadata.
            </p>
          </div>
          <a href="#audit-form" className="welcome-link">
            Start an audit <span>↗</span>
          </a>
        </section>

        <section className="audit-panel" id="dashboard">
          <div className="section-kicker">01 / WEBSITE ANALYSIS</div>
          <h2>Run a website audit</h2>
          <p className="section-description">
            Review key page metadata and save each result to your audit history.
          </p>

          <div id="audit-form">
            <AuditForm onAuditComplete={handleAuditComplete} />
          </div>
        </section>

        <section className="content-section" id="audit-results">
          <div className="section-heading">
            <div>
              <div className="section-kicker">02 / FINDINGS</div>
              <h2>Audit results</h2>
            </div>
            {selectedAudit && (
              <span className="result-indicator">
                <span className="online-dot" />
                Result selected
              </span>
            )}
          </div>
          <AuditResults audit={selectedAudit} />
        </section>

        <section className="content-section" id="activity">
          <div className="section-heading">
            <div>
              <div className="section-kicker">03 / MONITORING</div>
              <h2>Activity overview</h2>
            </div>
          </div>
          {selectedAudit ? (
            <ActivityDashboard
              auditId={selectedAudit.id || selectedAudit.auditId}
            />
          ) : (
            <div className="empty-state">
              <Activity size={25} />
              <strong>No audit activity selected</strong>
              <p>Run an audit to view its associated activity.</p>
            </div>
          )}
        </section>

        <section className="content-section" id="payment">
          <div className="section-heading">
            <div>
              <div className="section-kicker">04 / EXTENDED REPORT</div>
              <h2>Audit payments</h2>
            </div>
          </div>
          {selectedAudit ? (
            <PaymentSection
              key={`${selectedAudit.id || selectedAudit.auditId}-${savedLead?.leadId || ""}`}
              auditId={selectedAudit.id || selectedAudit.auditId}
              lead={savedLead}
            />
          ) : (
            <div className="empty-state">
              <CreditCard size={25} />
              <strong>Select an audit first</strong>
              <p>Payment options will appear after an audit is selected.</p>
            </div>
          )}
        </section>

        <section className="content-section" id="lead-follow-up">
          <div className="section-heading">
            <div>
              <div className="section-kicker">05 / RELATIONSHIPS</div>
              <h2>Lead follow-up</h2>
            </div>
          </div>
          {selectedAudit ? (
            <LeadForm
              key={selectedAudit.id || selectedAudit.auditId}
              auditId={selectedAudit.id || selectedAudit.auditId}
              onLeadSaved={setSavedLead}
            />
          ) : (
            <div className="empty-state">
              <UserRound size={25} />
              <strong>Connect a lead to an audit</strong>
              <p>Select an audit before adding its lead details.</p>
            </div>
          )}
        </section>

        <section className="content-section" id="outreach">
          <div className="section-heading">
            <div>
              <div className="section-kicker">06 / COMMUNICATION</div>
              <h2>Outreach drafts</h2>
            </div>
          </div>
          {selectedAudit ? (
            <OutreachDrafts
              auditId={selectedAudit.id || selectedAudit.auditId}
            />
          ) : (
            <div className="empty-state">
              <Send size={25} />
              <strong>Your next message starts with an audit</strong>
              <p>Select an audit to prepare outreach drafts.</p>
            </div>
          )}
        </section>

        <section className="content-section" id="history">
          <div className="section-heading">
            <div>
              <div className="section-kicker">07 / SAVED RECORDS</div>
              <h2>Audit history</h2>
              <p className="section-description">
                Revisit previous audits whenever you need them.
              </p>
            </div>
            <span className="history-count">
              {audits.length} {audits.length === 1 ? "record" : "records"}
            </span>
          </div>

          {loadingHistory ? (
            <div className="empty-state">
              <RefreshCw size={23} className="spin-icon" />
              <strong>Loading audit history...</strong>
            </div>
          ) : (
            <History audits={audits} onSelect={handleSelectAudit} />
          )}
        </section>

        <footer className="main-footer">
          <span>SignalSite · Website intelligence</span>
          <span>Built for clearer digital decisions.</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
