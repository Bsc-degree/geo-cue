import express from "express";
import { ObjectId } from "mongodb";
import db from "../db/connection.js";
import authMiddleware from "../middleware/authMiddleware.js";

const gamesCollection = db.collection("games");

const gameRouter = express.Router();
gameRouter.use(authMiddleware.requireAuth);

gameRouter.get("/mygames", async (req, res, next) => {
  try {
    const me = new ObjectId(req.user.userId);

    const games = await gamesCollection.find({ ownerId: me }).toArray();

    res.json(games);
  } catch (err) {
    next(err);
  }
});

gameRouter.patch("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid ID" });
    }

    const allowed = ["title", "description", "stations", "status"];
    const updates = {};
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) updates[key] = req.body[key];
    }

    const { title, description, stations, status } = updates;
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }
    if (title !== undefined && (typeof title !== "string" || !title.trim())) {
      return res.status(400).json({ message: "Title is required" });
    }
    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({ message: "Invalid description" });
    }
    if (stations !== undefined && !Array.isArray(stations)) {
      return res.status(400).json({ message: "Invalid stations" });
    }
    if (status !== undefined && !["draft", "published"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    // ownerId בתנאי החיפוש: אפשר לעדכן רק משחק של המשתמש המחובר
    const mine = {
      _id: new ObjectId(id),
      ownerId: new ObjectId(req.user.userId),
    };
    // משחק שמנהל הסתיר: אפשר לערוך את התוכן, אבל לא לשנות את הסטטוס
    const filter =
      status === undefined
        ? mine
        : { ...mine, status: { $ne: "hidden_by_admin" } };

    const game = await gamesCollection.findOneAndUpdate(
      filter,
      { $set: updates },
      { returnDocument: "after" },
    );

    if (!game) {
      const hidden = status !== undefined && (await gamesCollection.findOne(mine));
      return hidden
        ? res.status(403).json({ message: "An admin has hidden this game" })
        : res.status(404).json({ message: "Game not found" });
    }
    res.json(game);
  } catch (err) {
    next(err);
  }
});

export default gameRouter;
