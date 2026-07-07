import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import connectDB from "./src/config/db.js";
import enquiryRoutes from "./src/routes/enquiryRoutes.js";
import authRoutes from "./src/routes/authRoutes.js";
import paymentRoutes from "./src/routes/paymentRoutes.js";
import whatsappRoutes from "./src/routes/whatsappRoutes.js";
import { initWhatsApp } from "./src/services/whatsappService.js";

// Connect to Database
connectDB();

// Initialize WhatsApp Baileys Client
initWhatsApp();

const app = express();

// Configure CORS allowed origins
const allowedOrigins =process.env.ALLOWED_ORIGINS.split(",")

// Middlewares
app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (like mobile apps, curl, or postman)
      if (!origin) return callback(null, true);
      if (allowedOrigins.indexOf(origin) === -1) {
        const msg = `The CORS policy for this site does not allow access from the specified Origin: ${origin}`;
        return callback(new Error(msg), false);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(morgan("dev"));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/enquiries", enquiryRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/whatsapp", whatsappRoutes);

// Root route / Health check
app.get("/", (req, res) => {
  res.status(200).json({
    message: "Resort Backend API is running successfully",
    status: "Healthy",
  });
});

// Global Error Handler Middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    message: "An unexpected error occurred on the server",
    error: process.env.NODE_ENV === "development" ? err.message : {},
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
