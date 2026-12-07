import { useState } from "react";
import StudentForm from "./components/StudentForm";
import CourseForm from "./components/CourseForm";
import MarkForm from "./components/MarkForm";
import StudentList from "./components/StudentList";

export default function App() {
  const [refresh, setRefresh] = useState(0);
  const reload = () => setRefresh((r) => r + 1);

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="mx-auto max-w-6xl p-6">
        <h1 className="mb-6 text-3xl font-bold text-gray-800">
          Student Management System
        </h1>

        <div className="mb-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <StudentForm onDone={reload} />
          <CourseForm onDone={reload} />
          <MarkForm refresh={refresh} onDone={reload} />
        </div>

        <StudentList refresh={refresh} onDone={reload} />
      </div>
    </div>
  );
}
