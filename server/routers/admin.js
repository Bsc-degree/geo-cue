import express from "express";
import { ObjectId } from "mongodb";
import db from "../db/connection.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { audit } from "../utils/audit.js";

const adminRouter = express.Router();
adminRouter.use(authMiddleware.requireAuth, authMiddleware.requireAdmin);

const usersCollection = db.collection("users");
const participantsCollection = db.collection("participants");
const submissionsCollection = db.collection("submissions");
const reportsCollection = db.collection("reports");
const auditLogCollection = db.collection("auditLog");

const toId = (value) => (ObjectId.isValid(value) ? new ObjectId(value) : null);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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
      filter.status =
        req.query.status === "active" ? { $ne: "blocked" } : "blocked";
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

    const result = await usersCollection.updateOne(
      { _id: userId },
      { $set: { status } },
    );
    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "המשתמש לא נמצא" });
    }

    let stoppedSessions = 0;
    if (status === "blocked") {
      const r = await sessionsCollection.updateMany(
        { ownerId: userId, status: "active" },
        {
          $set: { status: "ended", endedAt: new Date(), stoppedByAdmin: true },
        },
      );
      stoppedSessions = r.modifiedCount;
    }
    await audit(
      req,
      `user.${status === "blocked" ? "block" : "unblock"}`,
      "user",
      userId,
      {
        stoppedSessions,
      },
    );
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
      return res
        .status(400)
        .json({ message: "אי אפשר לשנות את התפקיד של עצמך" });
    }

    const result = await usersCollection.updateOne(
      { _id: userId },
      { $set: { role } },
    );
    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "המשתמש לא נמצא" });
    }
    await audit(req, "user.role", "user", userId, { role });
    res.json({ message: "התפקיד עודכן" });
  } catch (err) {
    next(err);
  }
});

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
