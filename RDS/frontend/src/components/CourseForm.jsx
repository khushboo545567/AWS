import { useState } from "react";
import { api } from "../api";

const empty = { course_code: "", course_name: "", credits: 3 };

export default function CourseForm({ onDone }) {
  const [form, setForm] = useState(empty);
  const [msg, setMsg] = useState("");

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      const data = await api("/courses", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setMsg(data.message);
      setForm(empty);
      onDone();
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h3 className="text-lg font-semibold text-gray-800">Add Course</h3>
      <input
        className="input"
        name="course_code"
        placeholder="Course code (CS101)"
        value={form.course_code}
        onChange={change}
        required
      />
      <input
        className="input"
        name="course_name"
        placeholder="Course name"
        value={form.course_name}
        onChange={change}
        required
      />
      <input
        className="input"
        name="credits"
        type="number"
        min="1"
        max="10"
        value={form.credits}
        onChange={change}
      />
      <button className="btn">Add Course</button>
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
    </form>
  );
}
