// ============================================================
// /api/user — רמה 1: החשבון שלי (כל משתמש מחובר)
//
//   GET    /me                      הפרופיל שלי (מהמסד, כולל role והסכמות)
//   PATCH  /me                      עדכון שם תצוגה והסכמות
//   PATCH  /me/password             שינוי סיסמה
//   GET    /me/history              המשחקים ששיחקתי
//   GET    /me/history/:participantId   פירוט משחק אחד + ההגשות שלי בו
//   DELETE /me                      מחיקת החשבון וכל הנתונים שלי (N02)
//   GET    /profile                 נשאר לתאימות לאחור
//
// כל שאילתה מסוננת לפי req.user.userId, אף פעם לא לפי מזהה שמגיע מהלקוח.
// ============================================================
import express from "express";
import bcrypt from "bcryptjs";
import { ObjectId } from "mongodb";
import db from "../db/connection.js";
import authMiddleware from "../middleware/authMiddleware.js";

const userRouter = express.Router();
userRouter.use(authMiddleware.requireAuth);

const usersCollection = db.collection("users");
const gamesCollection = db.collection("games");
const sessionsCollection = db.collection("sessions");
const participantsCollection = db.collection("participants");
const submissionsCollection = db.collection("submissions");
const reportsCollection = db.collection("reports");

const clearCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
};

const myId = (req) => new ObjectId(req.user.userId);

// ---------- GET /me — הפרופיל שלי ----------
userRouter.get("/me", async (req, res, next) => {
  try {
    const me = myId(req);
    const [user, gamesCount] = await Promise.all([
      usersCollection.findOne({ _id: me }, { projection: { password: 0 } }),
      gamesCollection.countDocuments({ ownerId: me }),
    ]);
    if (!user) return res.status(404).json({ message: "המשתמש לא נמצא" });

    res.json({
      user: {
        userId: user._id.toString(),
        username: user.username,
        email: user.email,
        role: user.role ?? "user",
        status: user.status ?? "active",
        consents: {
          location: user.consents?.location ?? false,
          photos: user.consents?.photos ?? false,
        },
        createdAt: user.createdAt,
        // הלשונית "המשחקים שיצרתי" מוצגת רק כשיש לפחות משחק אחד
        gamesCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------- PATCH /me — שם תצוגה והסכמות ----------
// body: { username?, consents?: { location?: bool, photos?: bool } }
// אי אפשר לשנות כאן email, role או status.
userRouter.patch("/me", async (req, res, next) => {
  try {
    const $set = {};

    if (req.body.username !== undefined) {
      const username = String(req.body.username).trim();
      if (username.length < 2 || username.length > 40) {
        return res
          .status(400)
          .json({ message: "שם תצוגה חייב להיות 2–40 תווים" });
      }
      $set.username = username;
    }

    const consents = req.body.consents;
    if (consents !== undefined) {
      for (const key of ["location", "photos"]) {
        if (consents[key] !== undefined) {
          if (typeof consents[key] !== "boolean") {
            return res
              .status(400)
              .json({ message: `הסכמה ל-${key} חייבת להיות true/false` });
          }
          $set[`consents.${key}`] = consents[key];
          $set[`consents.${key}UpdatedAt`] = new Date();
        }
      }
    }

    if (Object.keys($set).length === 0) {
      return res.status(400).json({ message: "אין מה לעדכן" });
    }

    await usersCollection.updateOne({ _id: myId(req) }, { $set });
    res.json({ message: "הפרופיל עודכן" });
  } catch (err) {
    next(err);
  }
});

// ---------- PATCH /me/password — שינוי סיסמה ----------
// body: { currentPassword, newPassword }
userRouter.patch("/me/password", async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "חסרה סיסמה נוכחית או חדשה" });
    }
    if (String(newPassword).length < 6) {
      return res
        .status(400)
        .json({ message: "הסיסמה החדשה חייבת להכיל לפחות 6 תווים" });
    }

    const user = await usersCollection.findOne({ _id: myId(req) });
    const ok =
      user && (await bcrypt.compare(String(currentPassword), user.password));
    if (!ok) {
      return res.status(400).json({ message: "הסיסמה הנוכחית שגויה" });
    }

    const hashed = await bcrypt.hash(String(newPassword), 10);
    await usersCollection.updateOne(
      { _id: user._id },
      { $set: { password: hashed, passwordChangedAt: new Date() } },
    );
    res.json({ message: "הסיסמה עודכנה" });
  } catch (err) {
    next(err);
  }
});

// ---------- GET /me/history — המשחקים ששיחקתי ----------
userRouter.get("/me/history", async (req, res, next) => {
  try {
    const history = await participantsCollection
      .aggregate([
        { $match: { userId: myId(req) } },
        { $sort: { joinedAt: -1 } },
        {
          $lookup: {
            from: "sessions",
            localField: "sessionId",
            foreignField: "_id",
            as: "session",
          },
        },
        { $unwind: "$session" },
        {
          $lookup: {
            from: "games",
            localField: "session.gameId",
            foreignField: "_id",
            as: "game",
          },
        },
        { $unwind: { path: "$game", preserveNullAndEmptyArrays: true } },
        {
          $lookup: {
            from: "submissions",
            localField: "_id",
            foreignField: "participantId",
            as: "subs",
          },
        },
        {
          $project: {
            _id: 0,
            participantId: "$_id",
            nickname: 1,
            joinedAt: 1,
            completedStations: 1,
            gameId: "$session.gameId",
            gameTitle: { $ifNull: ["$game.title", "משחק שנמחק"] },
            sessionStatus: "$session.status",
            startedAt: "$session.startedAt",
            completedCount: { $size: { $ifNull: ["$completedStations", []] } },
            totalStations: { $size: { $ifNull: ["$game.stations", []] } },
            submissionsCount: { $size: "$subs" },
            lastCompletedAt: { $max: "$completedStations.completedAt" },
          },
        },
      ])
      .toArray();

    res.json({ history });
  } catch (err) {
    next(err);
  }
});

// ---------- GET /me/history/:participantId — פירוט משחק אחד ----------
userRouter.get("/me/history/:participantId", async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.participantId)) {
      return res.status(400).json({ message: "מזהה לא תקין" });
    }
    // ההרשאה יושבת בשאילתה: רק השתתפות שהיא שלי
    const participant = await participantsCollection.findOne({
      _id: new ObjectId(req.params.participantId),
      userId: myId(req),
    });
    if (!participant) return res.status(404).json({ message: "לא נמצא" });

    const session = await sessionsCollection.findOne({
      _id: participant.sessionId,
    });
    const game = session
      ? await gamesCollection.findOne({ _id: session.gameId })
      : null;
    const submissions = await submissionsCollection
      .find({ participantId: participant._id }, { projection: { ownerId: 0 } })
      .sort({ submittedAt: 1 })
      .toArray();

    const completedAt = new Map(
      (participant.completedStations ?? []).map((c) => [
        String(c.stationId),
        c.completedAt,
      ]),
    );
    const stations = [...(game?.stations ?? [])]
      .sort((a, b) => a.order - b.order)
      .map((s) => ({
        stationId: s.stationId,
        order: s.order,
        prompt: s.prompt,
        completedAt: completedAt.get(String(s.stationId)) ?? null,
      }));

    res.json({
      participant: {
        participantId: participant._id,
        nickname: participant.nickname,
        joinedAt: participant.joinedAt,
      },
      game: game ? { gameId: game._id, title: game.title } : null,
      session: session
        ? {
            sessionId: session._id,
            status: session.status,
            startedAt: session.startedAt,
          }
        : null,
      stations,
      submissions,
    });
  } catch (err) {
    next(err);
  }
});

// ---------- DELETE /me — מחיקת החשבון וכל הנתונים שלי (N02) ----------
// body: { password } — אישור מחדש לפני פעולה שאי אפשר לבטל.
// ב-MongoDB אין מפתחות זרים, ולכן מנקים כאן בקוד כל מה שקשור למשתמש.
userRouter.delete("/me", async (req, res, next) => {
  try {
    const me = myId(req);
    const user = await usersCollection.findOne({ _id: me });
    const ok =
      user &&
      req.body?.password &&
      (await bcrypt.compare(String(req.body.password), user.password));
    if (!ok) {
      return res
        .status(400)
        .json({ message: "צריך להזין את הסיסמה כדי למחוק את החשבון" });
    }

    // 1. מה ששיחקתי: ההשתתפויות וההגשות שלי במשחקים של אחרים
    const myParticipantIds = (
      await participantsCollection
        .find({ userId: me }, { projection: { _id: 1 } })
        .toArray()
    ).map((p) => p._id);
    await submissionsCollection.deleteMany({
      participantId: { $in: myParticipantIds },
    });
    await reportsCollection.deleteMany({
      participantId: { $in: myParticipantIds },
    });
    await participantsCollection.deleteMany({ userId: me });

    // 2. מה שיצרתי: המשחקים שלי וכל ההפעלות, המשתתפים וההגשות בהם.
    //    ownerId משוכפל בכל ה-collections, אז זו שאילתה אחת לכל אחד.
    await submissionsCollection.deleteMany({ ownerId: me });
    await participantsCollection.deleteMany({ ownerId: me });
    await sessionsCollection.deleteMany({ ownerId: me });
    await reportsCollection.deleteMany({ ownerId: me });
    await gamesCollection.deleteMany({ ownerId: me });
    // TODO: למחוק גם את קבצי התמונות מהאחסון (imageRef) כשיהיה אחסון תמונות

    // 3. המשתמש עצמו. את auditLog משאירים (אין בו נתונים אישיים מעבר למזהה).
    await usersCollection.deleteOne({ _id: me });

    res.clearCookie("token", clearCookieOptions);
    res.clearCookie("playToken", clearCookieOptions);
    res.json({ message: "החשבון וכל הנתונים שלך נמחקו" });
  } catch (err) {
    next(err);
  }
});

// --- נתיב מוגן (Profile) --- נשאר לתאימות לאחור
userRouter.get("/profile", (req, res) => {
  res.json({ message: "Access granted!", user: req.user });
});

export default userRouter;
