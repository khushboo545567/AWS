import "dotenv/config";
import express from "express";
import cors from "cors";
import { pool } from "./config/db.js";
import studentRoutes from "./routes/student.route.js";
import courseRoutes from "./routes/course.route.js";
import markRoutes from "./routes/mark.route.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "connected" });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
});

app.use("/api/students", studentRoutes);
app.use("/api/courses", courseRoutes);
app.use("/api/marks", markRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
