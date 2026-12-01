import express from "express";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import memberDetailsRoutes from "./routes/memberDetailsRoutes.js";
import organizationRoutes from "./routes/organizationRoutes.js";
import donationRoutes from "./routes/donationRoutes.js";
import programRoutes from "./routes/programRoutes.js";
import programCoordinatorRoutes from "./routes/programCoordinatorRoutes.js";
import programActivityRoutes from "./routes/programActivityRoutes.js";
import programDocumentRoutes from "./routes/programDocumentRoutes.js";
import programBeneficiaryRoutes from "./routes/programBeneficiaryRoutes.js";
import donationAllocationRoutes from "./routes/donationAllocationRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import path from "path";
import { fileURLToPath } from "url";
import multer from "multer";
import publicRoutes from "./routes/publicRoutes.js"

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.disable("x-powered-by");

app.use(express.json({ limit: "100kb" }));

// CORS configuration

const allowedOrigins = [
  "http://localhost:5173",
  ...(process.env.FRONTEND_URL || "")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean),
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);


app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "sms-charity-api",
  });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// User and Member management routes
app.use("/api/user", userRoutes);
app.use("/api/members", memberDetailsRoutes);
app.use("/api/organizations", organizationRoutes);
app.use("/api/donations", donationRoutes);
app.use("/api/programs", programRoutes);
app.use("/api/program-coordinators", programCoordinatorRoutes);
app.use("/api/program-activities", programActivityRoutes);
app.use("/api/program-documents", programDocumentRoutes);
app.use("/api/program-beneficiaries", programBeneficiaryRoutes);
app.use("/api/donation-allocations", donationAllocationRoutes);
app.use('/api/program-beneficiaries', programBeneficiaryRoutes);
app.use('/api/donation-allocations', donationAllocationRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Public routes
app.use("/api/public",publicRoutes)

// API 404 handler
app.use("/api", (_req, res) =>
  res.status(404).json({
    error: "API endpoint not found",
  }),
);

// General 404 handler
app.use((_req, res) =>
  res.status(404).json({
    error: "Not found",
  }),
);

// Error handler

app.use((error, _req, res, _next) => {
  console.error('API Error:', error.message);

  // Multer file upload errors
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        message: 'File size exceeds the 50 MB limit'
      });
    }

    return res.status(400).json({
      message: error.message
    });
  }

  // Unsupported file type
  if (error.code === 'UNSUPPORTED_PROGRAM_MEDIA') {
    return res.status(400).json({
      message: error.message
    });
  }

  const status =
    error.status >= 400 && error.status < 500
      ? error.status
      : 500;

  return res.status(status).json({
    message:
      status === 500
        ? 'Internal server error'
        : 'Invalid request'
  });
});

