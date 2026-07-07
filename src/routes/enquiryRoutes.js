import express from "express";
import {
  createEnquiry,
  getEnquiries,
  getEnquiryById,
  updateEnquiry,
  deleteEnquiry,
  getEnquiryStats,
} from "../controllers/enquiryController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

router.route("/")
  .post(createEnquiry)
  .get(requireAuth, getEnquiries);

router.route("/stats")
  .get(requireAuth, getEnquiryStats);

router.route("/:id")
  .get(requireAuth, getEnquiryById)
  .put(requireAuth, updateEnquiry)
  .delete(requireAuth, deleteEnquiry);

export default router;
