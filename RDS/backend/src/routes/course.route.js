import { Router } from "express";
import { pool } from "../config/db.js";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM courses ORDER BY id DESC");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/", async (req, res) => {
  const { course_code, course_name, credits } = req.body;
  if (!course_code || !course_name)
    return res
      .status(400)
      .json({ message: "course_code and course_name are required" });
  try {
    const [result] = await pool.query(
      "INSERT INTO courses (course_code, course_name, credits) VALUES (?, ?, ?)",
      [course_code, course_name, credits || 3],
    );
    res.status(201).json({ id: result.insertId, message: "Course added" });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY")
      return res.status(409).json({ message: "Course code already exists" });
    res.status(500).json({ message: err.message });
  }
});

export default router;
