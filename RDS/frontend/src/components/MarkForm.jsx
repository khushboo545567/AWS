import { useEffect, useState } from "react";
import { api } from "../api";

export default function MarkForm({ refresh, onDone }) {
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({
    student_id: "",
    course_id: "",
    marks: "",
  });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api("/students").then(setStudents).catch(console.error);
    api("/courses").then(setCourses).catch(console.error);
  }, [refresh]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      const data = await api("/marks", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setMsg(data.message);
      setForm({ student_id: "", course_id: "", marks: "" });
      onDone();
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h3 className="text-lg font-semibold text-gray-800">Add Marks</h3>
      <select
        className="input"
        name="student_id"
        value={form.student_id}
        onChange={change}
        required
      >
        <option value="">Select student</option>
        {students.map((s) => (
          <option key={s.id} value={s.id}>
            {s.first_name} {s.last_name}
          </option>
        ))}
      </select>
      <select
        className="input"
        name="course_id"
        value={form.course_id}
        onChange={change}
        required
      >
        <option value="">Select course</option>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>
            {c.course_code} - {c.course_name}
          </option>
        ))}
      </select>
      <input
        className="input"
        name="marks"
        type="number"
        min="0"
        max="100"
        step="0.01"
        placeholder="Marks (0-100)"
        value={form.marks}
        onChange={change}
        required
      />
      <button className="btn">Save Marks</button>
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
    </form>
  );
}
