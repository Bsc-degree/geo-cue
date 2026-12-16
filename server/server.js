import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRoutes from "./routers/auth.js";
import userRoutes from "./routers/user.js";
import playRoutes from "./routers/play.js";

const port = process.env.PORT;
const app = express();
app.use(
  cors({
    origin: "http://localhost:5173", // הפורט של Vite/React אצלך
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes); //  רמה 1: החשבון שלי
app.use("/api/play", playRoutes); //  רמה 0+: אורח ושחקן

// שגיאה לא צפויה בראוט: לא מחזירים פרטים פנימיים ללקוח
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: "שגיאת שרת" });
});

app.listen(port, () => console.log(`Mock Auth Server running on ${port}`));
