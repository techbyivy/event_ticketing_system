import express from "express";
import { createBooking, getBooking } from "../controllers/bookingController.js";
import { authenticate, requireRole } from "../middleware/user.js";

const router = express.Router();

router.post("/", authenticate, requireRole("attendee"), createBooking);
router.get("/:id", authenticate, requireRole("attendee"), getBooking);

export default router;