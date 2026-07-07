import express from "express";
import { generatePaymentLink, handleWebhook } from "../controllers/paymentController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/enquiry/:enquiryId/link", requireAuth, generatePaymentLink);
router.post("/webhook", handleWebhook);

export default router;
