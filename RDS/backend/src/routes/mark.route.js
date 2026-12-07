import { Router } from "express";
import { pool } from "../config/db.js";

const router = Router();

// Add or update marks for a student in a course
router.post("/", async (req, res) => {
  const { student_id, course_id, marks } = req.body;
  if (!student_id || !course_id || marks === undefined || marks === "")
    return res
      .status(400)
      .json({ message: "student_id, course_id and marks are required" });
  if (marks < 0 || marks > 100)
    return res.status(400).json({ message: "Marks must be between 0 and 100" });
  try {
    await pool.query(
      `INSERT INTO marks (student_id, course_id, marks) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE marks = VALUES(marks)`,
      [student_id, course_id, marks],
    );
    res.status(201).json({ message: "Marks saved" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
