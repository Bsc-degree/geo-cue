import express from "express";
import db from "../db/connection.js";
import authMiddleware from "../middleware/authMiddleware.js";

const playRouter = express.Router();
userRouter.use(authMiddleware.requirePlayer);

playRouter.post("/join", (req, res) => {});

export default playRouter;
