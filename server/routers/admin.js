// ============================================================
// /api/admin — רמה 3: מנהלי מערכת בלבד
// requireAuth + requireAdmin על כל הקובץ, וכל פעולה נרשמת ב-auditLog.
//
//   GET   /stats                       נתונים לסקירה הכללית
//   GET   /users?q=&role=&status=      חיפוש משתמשים (בלי סיסמאות)
//   PATCH /users/:id/status            חסימה / שחרור  { status: "active"|"blocked" }
//   PATCH /users/:id/role              שינוי תפקיד    { role: "user"|"admin" }
//   GET   /games?filter=reported|hidden|all
//   PATCH /games/:id/visibility        הסתרה / שחזור  { hidden: bool }
//   POST  /games/:id/reports/dismiss   סגירת הדיווחים על משחק
//   GET   /sessions                    הפעלות פעילות
//   POST  /sessions/:id/stop           עצירת חירום
//   GET   /audit?action=               יומן פעולות
// ============================================================
import express from "express";
import { ObjectId } from "mongodb";
import db from "../db/connection.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { audit } from "../utils/audit.js";

const adminRouter = express.Router();
adminRouter.use(authMiddleware.requireAuth, authMiddleware.requireAdmin);

const usersCollection = db.collection("users");
const gamesCollection = db.collection("games");
const sessionsCollection = db.collection("sessions");
const participantsCollection = db.collection("participants");
const submissionsCollection = db.collection("submissions");
const reportsCollection = db.collection("reports");
const auditLogCollection = db.collection("auditLog");

const toId = (value) => (ObjectId.isValid(value) ? new ObjectId(value) : null);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------- סקירה כללית ----------
adminRouter.get("/stats", async (req, res, next) => {
  try {
    const [
      usersCount,
      blockedUsers,
      publishedGames,
      hiddenGames,
      activeSessions,
      pendingReview,
      openReports,
      completion,
    ] = await Promise.all([
      usersCollection.countDocuments(),
      usersCollection.countDocuments({ status: "blocked" }),
      gamesCollection.countDocuments({ status: "published" }),
      gamesCollection.countDocuments({ status: "hidden_by_admin" }),
      sessionsCollection.countDocuments({ status: "active" }),
      submissionsCollection.countDocuments({
        "verification.status": { $in: ["pending", "manual_review"] },
      }),
      reportsCollection.countDocuments({ status: "open" }),
      // שיעור השלמה: משתתפים שסיימו את כל התחנות מתוך כל המשתתפים
      participantsCollection
        .aggregate([
          {
            $lookup: {
              from: "games",
              localField: "gameId",
              foreignField: "_id",
              as: "game",
            },
          },
          { $unwind: "$game" },
          {
            $project: {
              finished: {
                $and: [
                  { $gt: [{ $size: { $ifNull: ["$game.stations", []] } }, 0] },
                  {
                    $gte: [
                      { $size: { $ifNull: ["$completedStations", []] } },
                      { $size: { $ifNull: ["$game.stations", []] } },
                    ],
                  },
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              finished: { $sum: { $cond: ["$finished", 1, 0] } },
            },
          },
        ])
        .toArray(),
    ]);

    const { total = 0, finished = 0 } = completion[0] ?? {};
    res.json({
      usersCount,
      blockedUsers,
      publishedGames,
      hiddenGames,
      activeSessions,
      pendingReview,
      openReports,
      participantsCount: total,
      completionRate: total ? Math.round((finished / total) * 100) : null,
    });
  } catch (err) {
    next(err);
  }
});

// ---------- משתמשים ----------
adminRouter.get("/users", async (req, res, next) => {
  try {
    const filter = {};
    const q = req.query.q?.toString().trim();
    if (q) {
      const rx = { $regex: escapeRegex(q), $options: "i" };
      filter.$or = [{ email: rx }, { username: rx }];
    }
    if (["user", "admin"].includes(req.query.role)) {
      filter.role = req.query.role === "user" ? { $ne: "admin" } : "admin";
    }
    if (["active", "blocked"].includes(req.query.status)) {
      filter.status = req.query.status === "active" ? { $ne: "blocked" } : "blocked";
    }

    const users = await usersCollection
      .aggregate([
        { $match: filter },
        { $sort: { createdAt: -1 } },
        { $limit: 100 },
        {
          $lookup: {
            from: "games",
            localField: "_id",
            foreignField: "ownerId",
            as: "games",
          },
        },
        {
          $project: {
            _id: 0,
            userId: "$_id",
            username: 1,
            email: 1,
            role: { $ifNull: ["$role", "user"] },
            status: { $ifNull: ["$status", "active"] },
            createdAt: 1,
            gamesCount: { $size: "$games" },
          },
        },
      ])
      .toArray();
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/users/:id/status", async (req, res, next) => {
  try {
    const userId = toId(req.params.id);
    const { status } = req.body;
    if (!userId || !["active", "blocked"].includes(status)) {
      return res.status(400).json({ message: "בקשה לא תקינה" });
    }
    if (userId.toString() === req.user.userId) {
      return res.status(400).json({ message: "אי אפשר לחסום את עצמך" });
    }

    const result = await usersCollection.updateOne({ _id: userId }, { $set: { status } });
    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "המשתמש לא נמצא" });
    }

    let stoppedSessions = 0;
    if (status === "blocked") {
      // חסימה עוצרת גם את ההפעלות הפעילות של המשחקים שלו
      const r = await sessionsCollection.updateMany(
        { ownerId: userId, status: "active" },
        { $set: { status: "ended", endedAt: new Date(), stoppedByAdmin: true } },
      );
      stoppedSessions = r.modifiedCount;
    }
    await audit(req, `user.${status === "blocked" ? "block" : "unblock"}`, "user", userId, {
      stoppedSessions,
    });
    res.json({
      message: status === "blocked" ? "המשתמש נחסם" : "החסימה הוסרה",
      stoppedSessions,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/users/:id/role", async (req, res, next) => {
  try {
    const userId = toId(req.params.id);
    const { role } = req.body;
    if (!userId || !["user", "admin"].includes(role)) {
      return res.status(400).json({ message: "בקשה לא תקינה" });
    }
    if (userId.toString() === req.user.userId) {
      return res.status(400).json({ message: "אי אפשר לשנות את התפקיד של עצמך" });
    }

    const result = await usersCollection.updateOne({ _id: userId }, { $set: { role } });
    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "המשתמש לא נמצא" });
    }
    await audit(req, "user.role", "user", userId, { role });
    res.json({ message: "התפקיד עודכן" });
  } catch (err) {
    next(err);
  }
});

// ---------- תוכן ----------
// מנהל יכול להסתיר או לשחזר משחק, אבל לא לערוך את התוכן שלו.
adminRouter.get("/games", async (req, res, next) => {
  try {
    const filter = req.query.filter ?? "reported";
    const match = {};
    if (filter === "hidden") match.status = "hidden_by_admin";
    else if (filter !== "all") match.status = { $ne: "draft" };

    const pipeline = [
      { $match: match },
      {
        $lookup: {
          from: "reports",
          localField: "_id",
          foreignField: "gameId",
          as: "reports",
        },
      },
      {
        $addFields: {
          openReports: {
            $filter: { input: "$reports", cond: { $eq: ["$$this.status", "open"] } },
          },
        },
      },
    ];
    if (filter === "reported") {
      pipeline.push({ $match: { "openReports.0": { $exists: true } } });
    }
    pipeline.push(
      {
        $lookup: {
          from: "users",
          localField: "ownerId",
          foreignField: "_id",
          as: "owner",
        },
      },
      { $unwind: { path: "$owner", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          gameId: "$_id",
          title: 1,
          description: 1,
          status: 1,
          ownerName: { $ifNull: ["$owner.username", "משתמש שנמחק"] },
          ownerEmail: "$owner.email",
          stationsCount: { $size: { $ifNull: ["$stations", []] } },
          reportsCount: { $size: "$openReports" },
          reasons: { $slice: ["$openReports.reason", 5] },
        },
      },
      { $sort: { reportsCount: -1, title: 1 } },
      { $limit: 100 },
    );

    const games = await gamesCollection.aggregate(pipeline).toArray();
    res.json({ games });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/games/:id/visibility", async (req, res, next) => {
  try {
    const gameId = toId(req.params.id);
    if (!gameId) return res.status(400).json({ message: "מזהה לא תקין" });

    const hidden = Boolean(req.body.hidden);
    const result = await gamesCollection.updateOne(
      // משחזרים רק משחק שהוסתר, כדי לא להפוך טיוטה למשחק שפורסם
      hidden
        ? { _id: gameId, status: { $ne: "draft" } }
        : { _id: gameId, status: "hidden_by_admin" },
      { $set: { status: hidden ? "hidden_by_admin" : "published" } },
    );
    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "המשחק לא נמצא או שכבר במצב הזה" });
    }

    let stoppedSessions = 0;
    if (hidden) {
      const r = await sessionsCollection.updateMany(
        { gameId, status: "active" },
        { $set: { status: "ended", endedAt: new Date(), stoppedByAdmin: true } },
      );
      stoppedSessions = r.modifiedCount;
    }
    await audit(req, hidden ? "game.hide" : "game.restore", "game", gameId, {
      stoppedSessions,
    });
    res.json({ message: hidden ? "המשחק הוסתר" : "המשחק שוחזר", stoppedSessions });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/games/:id/reports/dismiss", async (req, res, next) => {
  try {
    const gameId = toId(req.params.id);
    if (!gameId) return res.status(400).json({ message: "מזהה לא תקין" });
    const r = await reportsCollection.updateMany(
      { gameId, status: "open" },
      { $set: { status: "dismissed", handledBy: new ObjectId(req.user.userId), handledAt: new Date() } },
    );
    await audit(req, "game.reports_dismiss", "game", gameId, { count: r.modifiedCount });
    res.json({ message: "הדיווחים נסגרו", count: r.modifiedCount });
  } catch (err) {
    next(err);
  }
});

// ---------- הפעלות ----------
adminRouter.get("/sessions", async (req, res, next) => {
  try {
    const sessions = await sessionsCollection
      .aggregate([
        { $match: { status: "active" } },
        { $sort: { startedAt: -1 } },
        { $lookup: { from: "games", localField: "gameId", foreignField: "_id", as: "game" } },
        { $unwind: { path: "$game", preserveNullAndEmptyArrays: true } },
        { $lookup: { from: "users", localField: "ownerId", foreignField: "_id", as: "owner" } },
        { $unwind: { path: "$owner", preserveNullAndEmptyArrays: true } },
        {
          $lookup: {
            from: "participants",
            localField: "_id",
            foreignField: "sessionId",
            as: "participants",
          },
        },
        {
          $project: {
            _id: 0,
            sessionId: "$_id",
            joinCode: 1,
            startedAt: 1,
            gameTitle: { $ifNull: ["$game.title", "—"] },
            ownerName: { $ifNull: ["$owner.username", "—"] },
            participantsCount: { $size: "$participants" },
          },
        },
      ])
      .toArray();
    res.json({ sessions });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/sessions/:id/stop", async (req, res, next) => {
  try {
    const sessionId = toId(req.params.id);
    if (!sessionId) return res.status(400).json({ message: "מזהה לא תקין" });

    const result = await sessionsCollection.updateOne(
      { _id: sessionId, status: "active" },
      { $set: { status: "ended", endedAt: new Date(), stoppedByAdmin: true } },
    );
    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "ההפעלה לא נמצאה או שכבר הסתיימה" });
    }
    await audit(req, "session.emergency_stop", "session", sessionId);
    res.json({ message: "ההפעלה נעצרה" });
  } catch (err) {
    next(err);
  }
});

// ---------- יומן פעולות ----------
adminRouter.get("/audit", async (req, res, next) => {
  try {
    const filter = {};
    const action = req.query.action?.toString().trim();
    if (action) filter.action = { $regex: `^${escapeRegex(action)}` };
    const entries = await auditLogCollection
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();
    res.json({ entries });
  } catch (err) {
    next(err);
  }
});

export default adminRouter;
