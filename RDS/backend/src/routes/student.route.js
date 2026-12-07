import { Router } from "express";
import { pool } from "../config/db.js";

const router = Router();

// All students with course count and average marks
router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT s.*, COUNT(m.id) AS total_courses, ROUND(AVG(m.marks), 2) AS avg_marks
      FROM students s
      LEFT JOIN marks m ON m.student_id = s.id
      GROUP BY s.id
      ORDER BY s.id DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Single student with marks
router.get("/:id", async (req, res) => {
  try {
    const [students] = await pool.query("SELECT * FROM students WHERE id = ?", [
      req.params.id,
    ]);
    if (!students.length)
      return res.status(404).json({ message: "Student not found" });

    const [marks] = await pool.query(
      `SELECT c.course_code, c.course_name, m.marks
       FROM marks m JOIN courses c ON c.id = m.course_id
       WHERE m.student_id = ?`,
      [req.params.id],
    );
    res.json({ ...students[0], marks });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Register student
router.post("/", async (req, res) => {
  const { first_name, last_name, email, phone, dob } = req.body;
  if (!first_name || !last_name || !email)
    return res
      .status(400)
      .json({ message: "first_name, last_name and email are required" });
  try {
    const [result] = await pool.query(
      "INSERT INTO students (first_name, last_name, email, phone, dob) VALUES (?, ?, ?, ?, ?)",
      [first_name, last_name, email, phone || null, dob || null],
    );
    res
      .status(201)
      .json({ id: result.insertId, message: "Student registered" });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY")
      return res.status(409).json({ message: "Email already exists" });
    res.status(500).json({ message: err.message });
  }
});

// Delete student
router.delete("/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM students WHERE id = ?", [req.params.id]);
    res.json({ message: "Student deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
