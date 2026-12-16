import express from "express";
import db from "../db/connection.js";
import authMiddleware from "../middleware/authMiddleware.js";

const userRouter = express.Router();
userRouter.use(authMiddleware.requireAuth);
const usersCollection = db.collection("users");

// --- נתיב מוגן (Profile) ---
userRouter.get("/profile", (req, res) => {
  res.json({ message: "Access granted!", user: req.user });
});

export default userRouter;
