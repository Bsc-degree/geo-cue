import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";
import db from "../db/connection.js";

const usersCollection = db.collection("users");

// מחזיר את המשתמש מהמסד לפי ה-cookie, או null (לא מחובר / חסום / טוקן פג).
async function loadUserFromToken(req) {
  let payload;
  try {
    payload = jwt.verify(req.cookies?.token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
  if (!ObjectId.isValid(payload.userId)) return null;
  const user = await usersCollection.findOne(
    { _id: new ObjectId(payload.userId) },
    { projection: { password: 0 } },
  );
  if (!user || user.status === "blocked") return null;
  return {
    userId: user._id.toString(),
    username: user.username,
    email: user.email,
    role: user.role ?? "user",
  };
}

// לראוטים שפתוחים לכולם אבל מתנהגים אחרת למשתמש מחובר
// (למשל הצטרפות למשחק: אורח או שחקן רשום). req.user יכול להיות null.
async function optionalAuth(req, res, next) {
  try {
    req.user = await loadUserFromToken(req);
    next();
  } catch (err) {
    next(err);
  }
}

// רמה 1: משתמש מחובר. אחריו יש req.user = { userId, username, email, role }
// קוראים את המשתמש מהמסד בכל בקשה (ולא רק מה-JWT), כדי שחסימה
// או שינוי תפקיד ייכנסו לתוקף מיד ולא רק כשהטוקן פג.
async function requireAuth(req, res, next) {
  let payload;
  try {
    payload = jwt.verify(req.cookies?.token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "צריך להתחבר" });
  }

  try {
    const user = await usersCollection.findOne(
      { _id: new ObjectId(payload.userId) },
      { projection: { password: 0 } },
    );
    if (!user) {
      return res.status(401).json({ message: "צריך להתחבר" });
    }
    if (user.status === "blocked") {
      return res.status(403).json({ message: "החשבון חסום" });
    }

    req.user = {
      userId: user._id.toString(),
      username: user.username,
      email: user.email,
      role: user.role ?? "user",
    };
    next();
  } catch (err) {
    next(err);
  }
}

// רמה 3: מנהל. תמיד בא אחרי requireAuth
function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin")
    return res.status(403).json({ message: "רק למנהלים" });
  next();
}

// רמה 0: אורח. טוקן משחק שמקבלים אחרי הצטרפות עם קוד
function requirePlayer(req, res, next) {
  try {
    req.player = jwt.verify(req.cookies?.playToken, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "צריך להצטרף עם קוד" });
  }
}

export default { requireAuth, optionalAuth, requireAdmin, requirePlayer };
