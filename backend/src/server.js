const express = require("express");
const cors = require("cors");
require("dotenv").config();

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

app.use(cors());
app.use(
  express.json({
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
  app.listen(5000, () => {
    console.log("Server running on port 5000");
  });
}

module.exports = app;
