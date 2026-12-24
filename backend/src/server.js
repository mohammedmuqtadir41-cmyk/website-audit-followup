const express = require("express");
const cors = require("cors");
require("./config/env")();

// Import database
require("./config/database");

// Import routes
const auditRoutes = require("./routes/audit.routes");
const leadRoutes = require("./routes/lead.routes");
const whatsappRoutes = require("./routes/whatsapp.routes");
const paymentRoutes = require("./routes/payment.routes");
const activityRoutes = require("./routes/activity.routes");
const outreachRoutes = require("./routes/outreach.routes");

const app = express();

app.use(cors({ origin: process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(",").map((item) => item.trim()) : true }));
app.use(
  express.json({ limit: "1mb",
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Website Audit API is running!",
  });
});

// WhatsApp APIs - Keep before Audit APIs
app.use("/api/audits", whatsappRoutes);

// Other APIs
app.use("/api/audits", auditRoutes);
app.use("/api/audits", leadRoutes);
app.use("/api/audits", paymentRoutes);
app.use("/api/audits", activityRoutes);
app.use("/api/audits", outreachRoutes);

const PORT = process.env.PORT || 5000;

// app.listen(PORT, () => {
//   console.log(`Server running on port ${PORT}`);
// });

if (require.main === module) {
  const port = Number(process.env.PORT || 5000);
  app.listen(port, () => console.log(`Server listening on port ${port} (WHATSAPP_MODE=${process.env.WHATSAPP_MODE || "not set"})`));
}

module.exports = app;
