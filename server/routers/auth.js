import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import db from "../db/connection.js";

const router = express.Router();
const usersCollection = db.collection("users");
const JWT_SECRET = process.env.JWT_SECRET;

// הגדרות אחידות ל-Cookie (משמשות גם בשמירה וגם במחיקה)
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production", // ב-localhost זה false, ב-HTTPS זה true
  sameSite: "lax",
  maxAge: 24 * 60 * 60 * 1000, // 24 שעות
};

// --- הרשמה (Register) ---
router.post("/register", async (req, res) => {
  try {
    const { username, email, password } = req.body;

    const existingUser = await usersCollection.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "המייל כבר רשום במערכת" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await usersCollection.insertOne({
      username,
      email,
      password: hashedPassword,
      role: "user",
      status: "active",
      createdAt: new Date(),
    });

    const userPayload = {
      userId: result.insertedId.toString(),
      username,
      email,
      role: "user",
    };

    const token = jwt.sign(userPayload, JWT_SECRET, { expiresIn: "24h" });

    res.cookie("token", token, cookieOptions);
    res.status(201).json({
      message: "המשתמש נרשם בהצלחה",
      user: userPayload,
    });
  } catch (error) {
    res.status(500).json({ message: "שגיאת שרת", error: error.message });
  }
});

// --- התחברות (Login) ---
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await usersCollection.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "מייל או סיסמה שגויים" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "מייל או סיסמה שגויים" });
    }
    if (user.status === "blocked") {
      return res.status(403).json({ message: "החשבון חסום" });
    }

    const userPayload = {
      userId: user._id.toString(),
      username: user.username,
      email: user.email,
      role: user.role ?? "user",
    };

    const token = jwt.sign(userPayload, JWT_SECRET, { expiresIn: "24h" });

    res.cookie("token", token, cookieOptions);
    res.json({
      message: "התחברת בהצלחה",
      user: userPayload,
    });
  } catch (error) {
    res.status(500).json({ message: "שגיאת שרת", error: error.message });
  }
});

// --- התנתקות (Logout) ---
router.post("/logout", (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });
  res.json({ message: "התנתקת בהצלחה" });
});

export default router;
