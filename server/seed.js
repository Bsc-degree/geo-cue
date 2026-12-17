// ============================================================
// נתוני דוגמה לפיתוח: משתמשים, משחקים, הפעלות, משתתפים, הגשות ודיווחים.
//
//   node seed.js           ממלא רק אם אין עדיין משתמשים במסד
//   node seed.js --reset   מוחק את כל ה-collections של האפליקציה וממלא מחדש
//
// כל המשתמשים מקבלים את הסיסמה 123456:
//   admin@geo-cue.test (מנהל), noa@geo-cue.test (יוצרת משחקים),
//   dan@geo-cue.test (שחקן), spam@geo-cue.test (חסום)
// לא להריץ על מסד של פרודקשן!
// ============================================================
import "dotenv/config";
import bcrypt from "bcryptjs";
import db from "./db/connection.js";

const COLLECTIONS = ["users", "games", "sessions", "participants", "submissions", "reports", "auditLog"];
const reset = process.argv.includes("--reset");

if (process.env.NODE_ENV === "production") {
  console.error("לא מריצים seed בפרודקשן");
  process.exit(1);
}

if (reset) {
  for (const name of COLLECTIONS) await db.collection(name).deleteMany({});
  console.log("המסד נוקה");
} else if ((await db.collection("users").countDocuments()) > 0) {
  console.log("כבר יש משתמשים במסד. להרצה מחדש: node seed.js --reset");
  process.exit(0);
}

const daysAgo = (d, h = 0) => new Date(Date.now() - d * 86400000 - h * 3600000);
const password = await bcrypt.hash("123456", 10);

// ---------- משתמשים ----------
const mkUser = (username, email, role = "user", status = "active", d = 30) => ({
  username,
  email,
  password,
  role,
  status,
  consents: { location: true, photos: false },
  createdAt: daysAgo(d),
});
const { insertedIds: u } = await db.collection("users").insertMany([
  mkUser("מנהלת המערכת", "admin@geo-cue.test", "admin", "active", 60),
  mkUser("נועה כהן", "noa@geo-cue.test", "user", "active", 40),
  mkUser("דן לוי", "dan@geo-cue.test", "user", "active", 20),
  mkUser("ספאמר", "spam@geo-cue.test", "user", "blocked", 5),
]);
const [adminId, noaId, danId, spamId] = Object.values(u);

// ---------- משחקים (התחנות מוטמעות במשחק) ----------
const station = (stationId, order, lng, lat, taskType, prompt, hint) => ({
  stationId,
  order,
  location: { type: "Point", coordinates: [lng, lat] },
  radiusM: 40,
  taskType,
  prompt,
  hint,
  hintAiApproved: true,
});
const { insertedIds: g } = await db.collection("games").insertMany([
  {
    ownerId: noaId,
    title: "מטמון בשוק הכרמל",
    description: "סיור טעמים ורמזים בין הדוכנים",
    status: "published",
    createdAt: daysAgo(14),
    stations: [
      station("s1", 1, 34.7686, 32.0688, "location", "הגיעו לכניסה הראשית של השוק", "חפשו את השלט הגדול"),
      station("s2", 2, 34.7692, 32.0678, "text", "מה המחיר של קילו תמרים בדוכן הפינתי?", "הדוכן עם הסוכך הירוק"),
      station("s3", 3, 34.7701, 32.0669, "photo", "צלמו את ציור הקיר בסמטה", null),
    ],
  },
  {
    ownerId: noaId,
    title: "חידות בנמל יפו",
    description: "טיוטה, עוד לא פורסם",
    status: "draft",
    createdAt: daysAgo(2),
    stations: [station("s1", 1, 34.7505, 32.0532, "location", "הגיעו למגדלור", null)],
  },
  {
    ownerId: spamId,
    title: "!!! זכו באייפון בחינם !!!",
    description: "קישור חשוד",
    status: "published",
    createdAt: daysAgo(4),
    stations: [station("s1", 1, 34.78, 32.08, "text", "הכניסו את מספר הכרטיס שלכם", null)],
  },
  {
    ownerId: danId,
    title: "סיבוב בפארק הירקון",
    description: "משחק קצר למשפחות",
    status: "published",
    createdAt: daysAgo(9),
    stations: [
      station("s1", 1, 34.8001, 32.0985, "location", "הגיעו לגשר העץ", null),
      station("s2", 2, 34.8049, 32.0999, "text", "כמה ברווזים בבריכה?", null),
    ],
  },
]);
const [carmelId, jaffaId, spamGameId, parkId] = Object.values(g);

// ---------- הפעלות ----------
const { insertedIds: s } = await db.collection("sessions").insertMany([
  { gameId: carmelId, ownerId: noaId, joinCode: "CARMEL", status: "active", startedAt: daysAgo(0, 2) },
  { gameId: carmelId, ownerId: noaId, joinCode: "OLD123", status: "ended", startedAt: daysAgo(7), endedAt: daysAgo(7) },
  { gameId: spamGameId, ownerId: spamId, joinCode: "FREE99", status: "active", startedAt: daysAgo(1) },
  { gameId: parkId, ownerId: danId, joinCode: "PARK42", status: "active", startedAt: daysAgo(0, 1) },
]);
const [carmelLive, carmelOld, spamLive, parkLive] = Object.values(s);

// ---------- משתתפים (userId: null = אורח) ----------
const done = (...ids) => ids.map((stationId, i) => ({ stationId, completedAt: daysAgo(7, 3 - i) }));
const { insertedIds: p } = await db.collection("participants").insertMany([
  { sessionId: carmelOld, gameId: carmelId, ownerId: noaId, userId: danId, nickname: "דני", completedStations: done("s1", "s2", "s3"), joinedAt: daysAgo(7, 4) },
  { sessionId: carmelLive, gameId: carmelId, ownerId: noaId, userId: danId, nickname: "דני", completedStations: done("s1"), joinedAt: daysAgo(0, 2) },
  { sessionId: carmelLive, gameId: carmelId, ownerId: noaId, userId: null, nickname: "אורחת", completedStations: [], joinedAt: daysAgo(0, 1) },
  { sessionId: spamLive, gameId: spamGameId, ownerId: spamId, userId: null, nickname: "קורבן", completedStations: [], joinedAt: daysAgo(1) },
  { sessionId: parkLive, gameId: parkId, ownerId: danId, userId: noaId, nickname: "נועה", completedStations: done("s1"), joinedAt: daysAgo(0, 1) },
]);
const [danOld, danLive, guestLive, spamVictim] = Object.values(p);

// ---------- הגשות ----------
const sub = (participantId, sessionId, gameId, ownerId, stationId, status, extra = {}) => ({
  participantId,
  sessionId,
  gameId,
  stationId,
  ownerId,
  answerText: null,
  imageRef: null,
  verification: { status, confidence: null, reviewedBy: null },
  submittedAt: daysAgo(0, 1),
  ...extra,
});
await db.collection("submissions").insertMany([
  sub(danOld, carmelOld, carmelId, noaId, "s1", "approved", { distanceM: 12, submittedAt: daysAgo(7, 3) }),
  sub(danOld, carmelOld, carmelId, noaId, "s2", "approved", { answerText: "25 ש\"ח", submittedAt: daysAgo(7, 2) }),
  sub(danOld, carmelOld, carmelId, noaId, "s3", "approved", { imageRef: "demo/mural.jpg", submittedAt: daysAgo(7, 1) }),
  sub(danLive, carmelLive, carmelId, noaId, "s1", "approved", { distanceM: 8 }),
  sub(danLive, carmelLive, carmelId, noaId, "s2", "manual_review", { answerText: "בערך 30" }),
  sub(guestLive, carmelLive, carmelId, noaId, "s1", "rejected", { distanceM: 420 }),
]);

// ---------- דיווחים ----------
await db.collection("reports").insertMany([
  { gameId: spamGameId, sessionId: spamLive, ownerId: spamId, participantId: spamVictim, userId: null, reason: "מבקש פרטי כרטיס אשראי", status: "open", createdAt: daysAgo(1) },
  { gameId: spamGameId, sessionId: spamLive, ownerId: spamId, participantId: guestLive, userId: null, reason: "ספאם", status: "open", createdAt: daysAgo(0, 5) },
]);

console.log("נוספו נתוני דוגמה. סיסמה לכל המשתמשים: 123456");
console.log({ adminId, noaId, danId, spamId, jaffaId });
process.exit(0);
