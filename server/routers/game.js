import express from "express";
import { ObjectId } from "mongodb";
import db from "../db/connection.js";
import authMiddleware from "../middleware/authMiddleware.js";

const gamesCollection = db.collection("games");

const gameRouter = express.Router();
gameRouter.use(authMiddleware.requireAuth);

gameRouter.get("/mygames", (req, res, next) => {
  try {
    const me = new ObjectId(req.user.userId);
    const games = gamesCollection.find({ ownerId: me });

    if (!games)
      return res.status(404).json({ message: "למשתמש זה לא קיים אף משחק" });

    res.json({
      games,
    });
  } catch (err) {
    next(err);
  }
});
