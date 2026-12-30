import express from "express";
import { checkIn } from "../controllers/checkinController.js";
import { authenticate, requireRole } from "../middleware/user.js";

const router = express.Router();

router.post("/", authenticate, requireRole("organiser"), checkIn);

export default router;