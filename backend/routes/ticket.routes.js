import express from "express";
import { getMyTickets } from "../controllers/ticketController.js";
import { authenticate, requireRole } from "../middleware/user.js";

const router = express.Router();

router.get("/mine", authenticate, requireRole("attendee"), getMyTickets);

export default router;