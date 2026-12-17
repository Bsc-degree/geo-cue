import { ObjectId } from "mongodb";
import db from "../db/connection.js";

const auditLogCollection = db.collection("auditLog");

// כל פעולה של מנהל נרשמת ביומן (ובמיוחד צפייה בנתונים אישיים).
// שימוש בתוך ראוט של אדמין:
//   await audit(req, "user.block", "user", userId, { reason });
export async function audit(req, action, targetType, targetId, details = null) {
  await auditLogCollection.insertOne({
    actorId: new ObjectId(req.user.userId),
    actorName: req.user.username,
    action,
    targetType,
    targetId,
    details,
    createdAt: new Date(),
  });
}
