import axios from "axios";

const API = axios.create({
  baseURL: "https://website-audit-followup.vercel.app/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Create a website audit
export const createAudit = async (url) => {
  const response = await API.post("/audits", {
    url,
  });

  return response.data;
};

// Get all audit history
export const getAudits = async () => {
  const response = await API.get("/audits");

  return response.data;
};

// Get one audit
export const getAuditById = async (id) => {
  const response = await API.get(`/audits/${id}`);
  const audit = response.data.data;

  // return response.data;

  //Suggest by github-copailet
  return {
    ...audit,
    finalUrl: audit.final_url,
    statusCode: audit.status_code,
    metaDescription: audit.meta_description,
    canonicalUrl: audit.canonical_url,
    firstH1: audit.first_h1,
    ogTitle: audit.og_title,
    ogDescription: audit.og_description,
  };
};

export const createLeadFollowup = (auditId, leadData) => {
  return API.post(`/audits/${auditId}/lead`, leadData);
};

export const sendMockWhatsApp = (auditId, leadId) => {
  return API.post(`/audits/${auditId}/lead/${leadId}/send-whatsapp`);
};

export const createPayment = (auditId, leadId) =>
  API.post(`/audits/${auditId}/payment`, { leadId });

export const simulatePaymentEvent = (paymentId, eventId, status) => {
  return API.post(`/audits/payment/${paymentId}/mock-event`, {
    eventId,
    status,
  });
};

export const getAuditActivity = (auditId) => {
  return API.get(`/audits/${auditId}/activity`);
};

export const getOutreachDrafts = (auditId) => {
  return API.get(`/audits/${auditId}/outreach`);
};

export default API;
