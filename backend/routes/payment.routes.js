import express from "express";
import { initiatePayment, mpesaCallback } from "../controllers/paymentController.js";
import { authenticate, requireRole } from "../middleware/user.js";

const router = express.Router();

router.post("/mpesa/pay", authenticate, requireRole("attendee"), initiatePayment);
router.post("/mpesa/callback", mpesaCallback); // no login: Safaricom calls this

export default router;