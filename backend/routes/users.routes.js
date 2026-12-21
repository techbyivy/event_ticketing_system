import express from "express";
import { signup, login } from "../controllers/userController.js";
import { authenticate } from "../middleware/user.js";

const router = express.Router();

router.post("/signup", signup);
router.post("/login", login);

// temporary route to test the middleware
router.get("/me", authenticate, (req, res) => {
  res.json({ loggedInAs: req.user });
});

export default router;