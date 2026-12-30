require("dotenv").config();
const dns = require('node:dns')
dns.setServers(['1.1.1.1', '8.8.8.8'])

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const path = require("path");

const authRoutes = require("./src/routes/authRoutes");
const teamRoutes = require("./src/routes/teamRoutes");
const projectRoutes = require("./src/routes/projectRoutes");
const workRoutes = require("./src/routes/workRoutes");

const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: false
}));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "BuildLedger API" });
});

app.use("/api/auth", authRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/work", workRoutes);

app.use((req, res) => res.status(404).json({ message: "Route not found" }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    message: err.status ? err.message : "An unexpected server error occurred."
  });
});

const port = Number(process.env.PORT) || 5000;
const mongoUri = process.env.MONGO_URI;

if (!mongoUri || !process.env.JWT_SECRET) {
  console.error("MONGO_URI and JWT_SECRET must be configured in backend/.env");
  process.exit(1);
}

mongoose.connect(mongoUri)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(port, () => console.log(`BuildLedger API running on port ${port}`));
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });
