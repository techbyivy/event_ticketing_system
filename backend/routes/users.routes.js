import express from "express";
import { signup, login, deleteAccount } from "../controllers/userController.js";
import { authenticate } from "../middleware/user.js";

const router = express.Router();

router.post("/signup", signup);
router.post("/login", login);
router.delete("/me", authenticate, deleteAccount);

// temporary route to test the middleware
router.get("/me", authenticate, (req, res) => {
  res.json({ loggedInAs: req.user });
});

export default router;