import express from "express";
import { getWhatsAppStatus, resetWhatsApp, initWhatsApp } from "../services/whatsappService.js";

const router = express.Router();

// @desc    Get WhatsApp connection status
// @route   GET /api/whatsapp/status
// @access  Public (Can be protected with admin auth later)
router.get("/status", (req, res) => {
  try {
    const status = getWhatsAppStatus();
    res.status(200).json(status);
  } catch (error) {
    res.status(500).json({ message: "Failed to get WhatsApp status", error: error.message });
  }
});

// @desc    Disconnect and reset WhatsApp (generates new QR)
// @route   POST /api/whatsapp/reset
// @access  Public (Can be protected with admin auth later)
router.post("/reset", async (req, res) => {
  try {
    await resetWhatsApp();
    res.status(200).json({ message: "WhatsApp reset successfully. Please fetch status to get the new QR code." });
  } catch (error) {
    res.status(500).json({ message: "Failed to reset WhatsApp", error: error.message });
  }
});

// @desc    Manually trigger WhatsApp connection / QR generation
// @route   POST /api/whatsapp/connect
// @access  Public
router.post("/connect", async (req, res) => {
  try {
    const status = getWhatsAppStatus();
    if (status.connected) {
      return res.status(400).json({ message: "WhatsApp is already connected." });
    }
    
    // Trigger initialization (runs asynchronously)
    initWhatsApp();
    
    res.status(200).json({ message: "WhatsApp connection sequence started. Please fetch status to get the QR code." });
  } catch (error) {
    res.status(500).json({ message: "Failed to start WhatsApp connection", error: error.message });
  }
});

export default router;
