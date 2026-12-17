// ============================================================
// /api/play — רמה 0 ומעלה: משחק בפועל (אורח או שחקן רשום)
//
//   POST /join          פתוח לכולם. קוד הצטרפות + כינוי → playToken ב-cookie
//   GET  /me            מצב ההשתתפות שלי (משחק, התקדמות)
//   GET  /station       התחנה הפעילה שלי
//   POST /submissions   הגשה לתחנה הפעילה
//   GET  /submissions   ההגשות שלי בהפעלה הזו
//   POST /report        דיווח על משחק חריג
//   POST /leave         יציאה מהמשחק (מחיקת playToken)
//
// כל מה שאחרי /join מסונן לפי req.player.participantId / sessionId
// שמגיעים מה-playToken, אף פעם לא לפי מזהה שהלקוח שולח.
// ============================================================
import express from "express";
import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";
import db from "../db/connection.js";
import authMiddleware from "../middleware/authMiddleware.js";

const { optionalAuth, requirePlayer } = authMiddleware;

const playRouter = express.Router();
const sessionsCollection = db.collection("sessions");
const gamesCollection = db.collection("games");
const participantsCollection = db.collection("participants");
const submissionsCollection = db.collection("submissions");
const reportsCollection = db.collection("reports");

const JWT_SECRET = process.env.JWT_SECRET;
const PLAY_TOKEN_HOURS = 12;

const playCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: PLAY_TOKEN_HOURS * 60 * 60 * 1000,
};

// ---------- עזרים ----------

// הגבלת קצב לניסיונות הצטרפות (N01): עד 10 ניסיונות ל-IP ב-10 דקות.
// בזיכרון בלבד; בפריסה עם כמה שרתים צריך Redis או express-rate-limit עם store.
const JOIN_WINDOW_MS = 10 * 60 * 1000;
const JOIN_MAX_ATTEMPTS = 10;
const joinAttempts = new Map(); // ip -> { count, resetAt }

function joinRateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip;
  const entry = joinAttempts.get(key);
  if (!entry || entry.resetAt < now) {
    joinAttempts.set(key, { count: 1, resetAt: now + JOIN_WINDOW_MS });
    return next();
  }
  entry.count += 1;
  if (entry.count > JOIN_MAX_ATTEMPTS) {
    return res
      .status(429)
      .json({ message: "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות" });
  }
  next();
}

// מרחק בין שתי נקודות במטרים (Haversine)
function distanceMeters([lng1, lat1], [lng2, lat2]) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function sortedStations(game) {
  return [...(game.stations ?? [])].sort((a, b) => a.order - b.order);
}

// התחנה הראשונה (לפי order) שעוד לא הושלמה, או null אם סיימתי
function currentStation(game, participant) {
  const done = new Set(
    (participant.completedStations ?? []).map((c) => String(c.stationId)),
  );
  return (
    sortedStations(game).find((s) => !done.has(String(s.stationId))) ?? null
  );
}

// טוען את ההשתתפות, ההפעלה והמשחק של מי שמחזיק ב-playToken.
// מחזיר null אם משהו מהם כבר לא קיים (למשל המשתתף נמחק).
async function loadPlayContext(req) {
  const { participantId, sessionId } = req.player;
  if (!ObjectId.isValid(participantId) || !ObjectId.isValid(sessionId)) {
    return null;
  }
  const participant = await participantsCollection.findOne({
    _id: new ObjectId(participantId),
    sessionId: new ObjectId(sessionId),
  });
  if (!participant) return null;

  const session = await sessionsCollection.findOne({
    _id: participant.sessionId,
  });
  if (!session) return null;

  const game = await gamesCollection.findOne({ _id: session.gameId });
  if (!game) return null;

  return { participant, session, game };
}

// middleware: אחרי requirePlayer, שם ב-req.play את { participant, session, game }
async function withPlayContext(req, res, next) {
  try {
    const ctx = await loadPlayContext(req);
    if (!ctx) {
      res.clearCookie("playToken", { ...playCookieOptions, maxAge: undefined });
      return res.status(401).json({ message: "צריך להצטרף עם קוד" });
    }
    req.play = ctx;
    next();
  } catch (err) {
    next(err);
  }
}

function publicStation(station) {
  // לא מחזירים את המיקום המדויק של התחנה, כדי שאי אפשר יהיה "לרמות"
  return {
    stationId: station.stationId,
    order: station.order,
    taskType: station.taskType,
    prompt: station.prompt,
    radiusM: station.radiusM,
    hint: station.hintAiApproved === false ? null : (station.hint ?? null),
  };
}

// ---------- POST /join — פתוח לכולם ----------
// body: { joinCode, nickname }
playRouter.post(
  "/join",
  joinRateLimit,
  optionalAuth,
  async (req, res, next) => {
    try {
      const joinCode = String(req.body.joinCode ?? "")
        .trim()
        .toUpperCase();
      const nickname = String(
        req.body.nickname ?? req.user?.username ?? "",
      ).trim();

      if (!joinCode) {
        return res.status(400).json({ message: "חסר קוד הצטרפות" });
      }
      if (!nickname || nickname.length > 30) {
        return res.status(400).json({ message: "כינוי חייב להיות 1–30 תווים" });
      }

      const session = await sessionsCollection.findOne({
        joinCode,
        status: "active",
      });
      if (!session) {
        return res
          .status(404)
          .json({ message: "קוד לא תקין או שהמשחק לא פעיל" });
      }

      const game = await gamesCollection.findOne({
        _id: session.gameId,
        status: "published",
      });
      if (!game) {
        return res.status(404).json({ message: "המשחק לא זמין" });
      }

      const userId = req.user ? new ObjectId(req.user.userId) : null;

      // משתמש רשום שכבר הצטרף להפעלה הזו ממשיך מאותה נקודה
      let participant = userId
        ? await participantsCollection.findOne({
            sessionId: session._id,
            userId,
          })
        : null;

      if (!participant) {
        const doc = {
          sessionId: session._id,
          gameId: game._id,
          ownerId: session.ownerId,
          userId, // null = אורח
          nickname,
          completedStations: [],
          joinedAt: new Date(),
        };
        const result = await participantsCollection.insertOne(doc);
        participant = { _id: result.insertedId, ...doc };
      }

      const playToken = jwt.sign(
        {
          participantId: participant._id.toString(),
          sessionId: session._id.toString(),
        },
        JWT_SECRET,
        { expiresIn: `${PLAY_TOKEN_HOURS}h` },
      );
      res.cookie("playToken", playToken, playCookieOptions);

      res.status(201).json({
        message: "הצטרפת למשחק",
        participant: {
          participantId: participant._id,
          nickname: participant.nickname,
          isGuest: participant.userId === null,
        },
        game: {
          gameId: game._id,
          title: game.title,
          description: game.description,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------- POST /leave — יציאה (תמיד מותר, גם אם הטוקן פג) ----------
playRouter.post("/leave", (req, res) => {
  res.clearCookie("playToken", { ...playCookieOptions, maxAge: undefined });
  res.json({ message: "יצאת מהמשחק" });
});

// מכאן והלאה רק מי שהצטרף עם קוד
playRouter.use(requirePlayer, withPlayContext);

// ---------- GET /me — מצב ההשתתפות שלי ----------
playRouter.get("/me", (req, res) => {
  const { participant, session, game } = req.play;
  const total = game.stations?.length ?? 0;
  const completed = participant.completedStations?.length ?? 0;

  res.json({
    participant: {
      participantId: participant._id,
      nickname: participant.nickname,
      isGuest: participant.userId === null,
      completedStations: participant.completedStations ?? [],
    },
    session: { sessionId: session._id, status: session.status },
    game: {
      gameId: game._id,
      title: game.title,
      description: game.description,
    },
    progress: { completed, total, finished: total > 0 && completed >= total },
  });
});

// ---------- GET /station — התחנה הפעילה שלי ----------
playRouter.get("/station", (req, res) => {
  const { participant, session, game } = req.play;
  if (session.status !== "active") {
    return res.status(409).json({ message: "ההפעלה הסתיימה" });
  }
  const station = currentStation(game, participant);
  if (!station) {
    return res.json({ finished: true, station: null });
  }
  res.json({
    finished: false,
    station: publicStation(station),
    progress: {
      completed: participant.completedStations?.length ?? 0,
      total: game.stations.length,
    },
  });
});

// ---------- POST /submissions — הגשה לתחנה הפעילה ----------
// body: { stationId, answerText?, location?: { lat, lng }, imageRef? }
playRouter.post("/submissions", async (req, res, next) => {
  try {
    const { participant, session, game } = req.play;
    if (session.status !== "active") {
      return res.status(409).json({ message: "ההפעלה הסתיימה" });
    }

    const station = currentStation(game, participant);
    if (!station) {
      return res.status(409).json({ message: "כבר סיימת את כל התחנות" });
    }
    // מותר להגיש רק לתחנה הפעילה, לא לקפוץ קדימה
    if (String(req.body.stationId) !== String(station.stationId)) {
      return res.status(400).json({ message: "אפשר להגיש רק לתחנה הפעילה" });
    }

    const answerText =
      req.body.answerText != null
        ? String(req.body.answerText).slice(0, 2000)
        : null;
    // TODO: העלאת תמונה דרך קישור חתום. כאן רק שומרים הפניה שכבר הועלתה.
    const imageRef =
      req.body.imageRef != null ? String(req.body.imageRef) : null;

    // בדיקת מיקום מול רדיוס התחנה
    let distanceM = null;
    let inRadius = null;
    const lat = Number(req.body.location?.lat);
    const lng = Number(req.body.location?.lng);
    const hasLocation =
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180;
    if (hasLocation && station.location?.coordinates) {
      distanceM = Math.round(
        distanceMeters([lng, lat], station.location.coordinates),
      );
      inRadius = distanceM <= (station.radiusM ?? 30);
    }

    // אימות ראשוני:
    // - מחוץ לרדיוס → נדחה מיד
    // - משימת מיקום בתוך הרדיוס → מאושר
    // - שאר המשימות (טקסט/תמונה) → pending, עד שה-AI או היוצר יבדקו
    let status;
    if (inRadius === false) status = "rejected";
    else if (station.taskType === "location" && inRadius === true)
      status = "approved";
    else if (station.taskType === "location")
      status = "rejected"; // אין מיקום
    else status = "pending";

    const submission = {
      participantId: participant._id,
      sessionId: session._id,
      gameId: game._id,
      stationId: station.stationId,
      ownerId: session.ownerId,
      answerText,
      imageRef,
      location: hasLocation ? { type: "Point", coordinates: [lng, lat] } : null,
      distanceM,
      verification: { status, confidence: null, reviewedBy: null },
      submittedAt: new Date(),
    };
    const result = await submissionsCollection.insertOne(submission);

    let stationCompleted = false;
    if (status === "approved") {
      // עדכון אטומי: לא מוסיף את התחנה פעמיים גם אם יש שתי הגשות במקביל
      const upd = await participantsCollection.updateOne(
        {
          _id: participant._id,
          "completedStations.stationId": { $ne: station.stationId },
        },
        {
          $push: {
            completedStations: {
              stationId: station.stationId,
              completedAt: new Date(),
            },
          },
        },
      );
      stationCompleted = upd.modifiedCount === 1;
    }

    const messages = {
      approved: "התחנה הושלמה!",
      rejected:
        inRadius === false
          ? `את/ה רחוק/ה מהתחנה (${distanceM} מ')`
          : "ההגשה נדחתה",
      pending: "ההגשה התקבלה ונמצאת בבדיקה",
    };

    res.status(201).json({
      message: messages[status],
      submission: {
        submissionId: result.insertedId,
        status,
        distanceM,
      },
      stationCompleted,
    });
  } catch (err) {
    next(err);
  }
});

// ---------- GET /submissions — ההגשות שלי ----------
playRouter.get("/submissions", async (req, res, next) => {
  try {
    const list = await submissionsCollection
      .find(
        { participantId: req.play.participant._id }, // רק שלי
        { projection: { ownerId: 0 } },
      )
      .sort({ submittedAt: -1 })
      .toArray();
    res.json({ submissions: list });
  } catch (err) {
    next(err);
  }
});

// ---------- POST /report — דיווח על משחק ----------
// body: { reason }
playRouter.post("/report", async (req, res, next) => {
  try {
    const reason = String(req.body.reason ?? "").trim();
    if (!reason || reason.length > 500) {
      return res
        .status(400)
        .json({ message: "סיבת הדיווח חייבת להיות 1–500 תווים" });
    }
    const { participant, session, game } = req.play;

    // דיווח אחד למשתתף על כל משחק
    const result = await reportsCollection.updateOne(
      { gameId: game._id, participantId: participant._id },
      {
        $setOnInsert: {
          gameId: game._id,
          sessionId: session._id,
          ownerId: game.ownerId,
          participantId: participant._id,
          userId: participant.userId,
          reason,
          status: "open",
          createdAt: new Date(),
        },
      },
      { upsert: true },
    );
    if (result.upsertedCount === 0) {
      return res.status(409).json({ message: "כבר דיווחת על המשחק הזה" });
    }
    res.status(201).json({ message: "תודה, הדיווח נשלח" });
  } catch (err) {
    next(err);
  }
});

export default playRouter;
