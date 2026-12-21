Website Audit & Lead Follow-up

A full-stack web application that audits website metadata, stores audit history, manages fictional leads, generates WhatsApp follow-up attempts, simulates payments and creates outreach drafts.

1. Project Overview

The application allows users to:

- Submit a website URL for a basic metadata audit.
- Extract the page title, meta description, canonical URL, first H1, Open Graph title and description.
- Save audit results in an SQLite database.
- View previous website audits.
- Save fictional lead details and record WhatsApp consent.
- Demonstrate WhatsApp follow-up using mock mode.
- Create extended audit payment records using mock payment mode.
- Simulate successful and failed payment results.
- View audit, lead, WhatsApp and payment activity.
- Generate LinkedIn and WhatsApp outreach drafts.

2. Technology Stack

Frontend

- React.js
- Vite
- Axios
- CSS

Backend

- Node.js
- Express.js
- Axios
- Cheerio

Database

- SQLite
- better-sqlite3

Testing and CI

- Jest
- Supertest
- GitHub Actions

3. Project Structure

website-audit-followup/
│
├── backend/
│ ├── src/
│ │ ├── config/
│ │ ├── controllers/
│ │ ├── routes/
│ │ ├── services/
│ │ └── server.js
│ │
│ ├── tests/
│ │ └── api.test.js
│ │
│ ├── data/
│ ├── package.json
│ └── .gitignore
│
├── frontend/
│ ├── src/
│ │ ├── components/
│ │ ├── services/
│ │ ├── App.jsx
│ │ └── App.css
│ │
│ └── package.json
│
├── .github/
│ └── workflows/
│ └── ci.yml
│
└── README.md

4. Requirements

Install the following:

- Node.js 22 or compatible version
- npm
- Git
- Visual Studio Code (recommended)

5. Installation

Clone the repository:

git clone https://github.com/rahman1-dev/website-audit-followup.git
cd website-audit-followup

Backend setup

cd backend
npm install

Start the backend:

npm run dev

Backend URL:

http://localhost:5000

Frontend setup

Open another terminal:

cd frontend
npm install
npm run dev

Frontend URL:

http://localhost:5173

6. Database

The application uses SQLite to store audit and related application records.

The database file is created automatically when the backend starts.

Database location:

backend/data/website-audit.db

The database is excluded from Git to avoid uploading local test records.

7. API Endpoints

Method| Endpoint| Purpose
POST| "/api/audits"| Create website audit
GET| "/api/audits"| Get audit history
GET| "/api/audits/:id"| Get audit details
GET| "/api/audits/:auditId/activity"| Get activity history
GET| "/api/audits/:auditId/outreach"| Generate outreach drafts
POST| "/api/audits/:auditId/lead"| Save lead information
POST| "/api/audits/:auditId/payment"| Create payment record

Additional payment and WhatsApp routes are implemented in their respective route files.

8. Running Automated Tests

Navigate to the backend folder:

cd backend

Run:

npm test

The Jest and Supertest test suite checks:

- Invalid audit ID handling.
- WhatsApp consent validation.
- Lead creation.
- Outreach draft generation.
- Duplicate payment event handling.

9. Continuous Integration

GitHub Actions automatically runs the backend tests when code is pushed or a pull request is created against the configured branches.

Workflow file:

.github/workflows/ci.yml

10. Integration Modes and Limitations

WhatsApp: Mock mode is used for demonstration. No real WhatsApp message is sent. A real integration requires an approved Meta WhatsApp Cloud API setup, credentials and an approved message template.

Payments: Mock payment mode is used for demonstration. No real payment is processed. A real SkipCash integration requires sandbox or approved provider credentials, the documented checkout flow and verified payment notifications.

Website auditing: The current audit performs basic metadata inspection. It is not a complete SEO, security or performance audit.

11. Security Considerations

- API credentials must remain on the backend.
- Environment files and database files must not be committed.
- Website URLs must be validated before server-side fetching.
- Private and local network destinations should be rejected.
- Payment status must be verified server-side.
- Only fictional lead data and test recipients should be used for demonstrations.

12. Current Project Status

- Website metadata auditing: Implemented
- SQLite audit storage: Implemented
- Audit history: Implemented
- Lead management and consent: Implemented
- WhatsApp mock workflow: Implemented
- Payment mock workflow: Implemented
- Activity dashboard: Implemented
- Outreach draft generation: Implemented
- Automated backend tests: Implemented
- GitHub Actions CI: Implemented

13. Demo and Testing

Use fictional lead information and mock integrations during the demonstration.

Show the website audit, saved history, lead consent, mock WhatsApp attempt, simulated payment, activity dashboard, outreach drafts and successful GitHub Actions test run.

No real customer messages or payments are required.
