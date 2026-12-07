import { useState } from "react";
import { api } from "../api";

const empty = { first_name: "", last_name: "", email: "", phone: "", dob: "" };

export default function StudentForm({ onDone }) {
  const [form, setForm] = useState(empty);
  const [msg, setMsg] = useState("");

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      const data = await api("/students", {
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
      <h3 className="text-lg font-semibold text-gray-800">Register Student</h3>
      <input
        className="input"
        name="first_name"
        placeholder="First name"
        value={form.first_name}
        onChange={change}
        required
      />
      <input
        className="input"
        name="last_name"
        placeholder="Last name"
        value={form.last_name}
        onChange={change}
        required
      />
      <input
        className="input"
        name="email"
        type="email"
        placeholder="Email"
        value={form.email}
        onChange={change}
        required
      />
      <input
        className="input"
        name="phone"
        placeholder="Phone"
        value={form.phone}
        onChange={change}
      />
      <input
        className="input"
        name="dob"
        type="date"
        value={form.dob}
        onChange={change}
      />
      <button className="btn">Register</button>
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
    </form>
  );
}
