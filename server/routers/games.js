// ============================================================
// /api/games — רמה 1–2: יצירה (כל משתמש) ועבודה על המשחקים שלי
// כרגע רק מה שדף הפרופיל צריך. ההרשאה של "יוצר" יושבת בשאילתה:
// כל שאילתה כוללת { ownerId: me }.
// ============================================================
import express from "express";
import { ObjectId } from "mongodb";
import db from "../db/connection.js";
import authMiddleware from "../middleware/authMiddleware.js";

const gamesRouter = express.Router();
gamesRouter.use(authMiddleware.requireAuth);

const gamesCollection = db.collection("games");

// GET /api/games/mine — המשחקים שיצרתי, עם מספר ההפעלות והמשתתפים
gamesRouter.get("/mine", async (req, res, next) => {
  try {
    const me = new ObjectId(req.user.userId);
    const games = await gamesCollection
      .aggregate([
        { $match: { ownerId: me } },
        { $sort: { createdAt: -1, _id: -1 } },
        {
          $lookup: {
            from: "sessions",
            localField: "_id",
            foreignField: "gameId",
            as: "sessions",
          },
        },
        {
          $lookup: {
            from: "participants",
            localField: "_id",
            foreignField: "gameId",
            as: "participants",
          },
        },
        {
          $project: {
            _id: 0,
            gameId: "$_id",
            title: 1,
            description: 1,
            status: 1,
            createdAt: 1,
            stationsCount: { $size: { $ifNull: ["$stations", []] } },
            sessionsCount: { $size: "$sessions" },
            participantsCount: { $size: "$participants" },
            activeSessions: {
              $map: {
                input: {
                  $filter: {
                    input: "$sessions",
                    cond: { $eq: ["$$this.status", "active"] },
                  },
                },
                in: {
                  sessionId: "$$this._id",
                  joinCode: "$$this.joinCode",
                  startedAt: "$$this.startedAt",
                },
              },
            },
          },
        },
      ])
      .toArray();
    res.json({ games });
  } catch (err) {
    next(err);
  }
});

export default gamesRouter;
