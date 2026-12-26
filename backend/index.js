import express from "express";
import cors from "cors";
import chalk from "chalk";
import dotenv from "dotenv";
import pool from "./db/db.js";
dotenv.config();

import userRoutes from "./routes/users.routes.js";
import eventRoutes from "./routes/event.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import checkinRoutes from "./routes/checkin.routes.js";

const PORT = process.env.PORT || 5000;
const app = express();

// middleware
app.use(cors());          // lets the React frontend call this API
app.use(express.json());  // lets us read JSON request bodies
app.use("/api/users", userRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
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

startServer();