import { useEffect, useState } from "react";
import { api } from "../api";

export default function StudentList({ refresh, onDone }) {
  const [students, setStudents] = useState([]);
  const [details, setDetails] = useState(null);

  useEffect(() => {
    api("/students").then(setStudents).catch(console.error);
  }, [refresh]);

  const view = async (id) => setDetails(await api(`/students/${id}`));

  const remove = async (id) => {
    if (!confirm("Delete this student?")) return;
    await api(`/students/${id}`, { method: "DELETE" });
    setDetails(null);
    onDone();
  };

  return (
    <div className="card">
      <h3 className="text-lg font-semibold text-gray-800">Students</h3>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-gray-600">
              <th className="p-3">ID</th>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Courses</th>
              <th className="p-3">Avg</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id} className="border-b hover:bg-gray-50">
                <td className="p-3">{s.id}</td>
                <td className="p-3 font-medium">
                  {s.first_name} {s.last_name}
                </td>
                <td className="p-3">{s.email}</td>
                <td className="p-3">{s.phone}</td>
                <td className="p-3">{s.total_courses}</td>
                <td className="p-3">{s.avg_marks ?? "-"}</td>
                <td className="flex gap-2 p-3">
                  <button className="btn" onClick={() => view(s.id)}>
                    View
                  </button>
                  <button
                    className="btn btn-danger"
                    onClick={() => remove(s.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr>
                <td colSpan="7" className="p-6 text-center text-gray-400">
                  No students yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {details && (
        <div className="rounded-lg bg-gray-50 p-4">
          <h4 className="mb-2 font-semibold text-gray-800">
            {details.first_name} {details.last_name}: Marks
          </h4>
          {details.marks.length === 0 ? (
            <p className="text-sm text-gray-500">No marks yet.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {details.marks.map((m) => (
                <li key={m.course_code}>
                  {m.course_code} - {m.course_name}: <b>{m.marks}</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
