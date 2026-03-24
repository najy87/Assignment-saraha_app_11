import express from "express";
import { connectDB } from "./DB/connection.js";
import { authRouter, userRouter } from "./modules/index.js";
const app = express();
const port = 3000;
import cors from "cors";
import { redisConnect } from "./DB/redis.connection.js";

// database connection
connectDB();
redisConnect();
// Middleware

app.use(express.json()); // pasing data from body raw
app.use("/uploads", express.static("uploads"));
app.use(cors("*"));

// Routing
app.use("/auth", authRouter);
app.use("/user", userRouter);
app.use((error, req, res, next) => {
  if (error.massege == "jwt expired")
    error.massege = "token is expired , please login again";
  return res.status(error.cause || 500).json({
    massege: error.massege,
    details: error.details?.length == 0 ? undefined : error.details,
    stack: error.stack,
    success: false,
  });
});

// Start server
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
