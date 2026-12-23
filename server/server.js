import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRoutes from "./routers/auth.js";
import userRoutes from "./routers/user.js";
import gamesRoutes from "./routers/game.js";
import adminRoutes from "./routers/admin.js";

const port = process.env.PORT;
const app = express();
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/games", gamesRoutes);
app.use("/api/admin", adminRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: "שגיאת שרת" });
});

app.listen(port, () => console.log(`Mock Auth Server running on ${port}`));
