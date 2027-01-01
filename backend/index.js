import "dotenv/config";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import express from "express";
import cors from "cors";
import chalk from "chalk";
import pool from "./db/db.js";


import userRoutes from "./routes/users.routes.js";
import eventRoutes from "./routes/event.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import ticketRoutes from "./routes/ticket.routes.js";
import checkinRoutes from "./routes/checkin.routes.js";

const PORT = process.env.PORT || 5000;
const app = express();

app.set("trust proxy", 1); // for hosts with one proxy in front, e.g. Render

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "10kb" }));

app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  // match this to your real callback route
skip: (req) => req.originalUrl.startsWith("/api/payments/mpesa/callback"),
}));

app.use(["/api/users/login", "/api/users/register"], rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true, // only failed attempts count here
}));

// middleware
app.set("trust proxy")
app.use("/api/users", userRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/checkin", checkinRoutes);

// health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

const startServer = async () => {
  try {
    await pool.query("SELECT NOW()");
    console.log(chalk.green("Postgres connected successfully!!"));

    app.listen(PORT, () => {
      console.log(chalk.green(`server is running on http://localhost:${PORT}`));
    });
  } catch (error) {
    console.log(chalk.red(`database connection failed with error: ${error.message}`));
    process.exit(1);
  }
};

// Root route
app.get("/", (req, res) => {
  res.json({
    message: "Event Ticketing System API is running!",
    status: "success"
  });
});

startServer();