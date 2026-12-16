import jwt from "jsonwebtoken";

// רמה 1: משתמש מחובר. אחריו יש req.user = { userId, role }
function requireAuth(req, res, next) {
  try {
    req.user = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "צריך להתחבר" });
  }
}

// רמה 3: מנהל. תמיד בא אחרי requireAuth
function requireAdmin(req, res, next) {
  if (req.user.role !== "admin")
    return res.status(403).json({ message: "רק למנהלים" });
  next();
}

// רמה 0: אורח. טוקן משחק שמקבלים אחרי הצטרפות עם קוד
function requirePlayer(req, res, next) {
  try {
    req.player = jwt.verify(req.cookies.playToken, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "צריך להצטרף עם קוד" });
  }
}

export default { requireAuth, requireAdmin, requirePlayer };
