import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";
import db from "../db/connection.js";
const usersCollection = db.collection("users");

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

function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin")
    return res.status(403).json({ message: "רק למנהלים" });
  next();
}

export default { requireAuth, requireAdmin };
