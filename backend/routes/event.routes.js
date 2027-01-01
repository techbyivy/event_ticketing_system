import express from "express";
import {
  getEvents,
  getMyEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
} from "../controllers/eventController.js";
import { authenticate, requireRole } from "../middleware/user.js";
import { getDashboard } from "../controllers/dashboardController.js";

const router = express.Router();

router.get("/", getEvents);
router.get("/mine", authenticate, requireRole("organiser"), getMyEvents); // before "/:id"!
router.get("/:id", getEventById);
router.post("/", authenticate, requireRole("organiser"), createEvent);
router.put("/:id", authenticate, requireRole("organiser"), updateEvent);
router.delete("/:id", authenticate, requireRole("organiser"), deleteEvent);
router.get("/:id/dashboard", authenticate, requireRole("organiser"), getDashboard);

export default router;