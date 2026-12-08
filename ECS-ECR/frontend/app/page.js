"use client";

import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "";

export default function Home() {
  const [todos, setTodos] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadTodos() {
    const res = await fetch(`${API}/api/todos`);
    const data = await res.json();
    setTodos(data);
  }

  useEffect(() => {
    loadTodos();
  }, []);

  async function addTodo(e) {
    e.preventDefault();

    if (!text.trim()) return;

    try {
      setLoading(true);

      await fetch(`${API}/api/todos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      setText("");
      await loadTodos();
    } catch (error) {
      console.error("Failed to add todo:", error);
    } finally {
      setLoading(false);
    }
  }

  async function deleteTodo(id) {
    try {
      await fetch(`${API}/api/todos/${id}`, {
        method: "DELETE",
      });

      await loadTodos();
    } catch (error) {
      console.error("Failed to delete todo:", error);
    }
  }

  return (
    <main className="min-h-screen bg-black px-4 py-16 text-white">
      <div className="mx-auto w-full max-w-lg rounded-2xl bg-[#171717] p-7 shadow-[0_0_35px_rgba(255,95,31,0.18)]">
        <h1 className="mb-8 text-center text-3xl font-bold tracking-wide text-[#ff5f1f] drop-shadow-[0_0_10px_rgba(255,95,31,0.8)]">
          My Todos
        </h1>

        {/* Add Todo Form */}
        <form onSubmit={addTodo} className="mb-8 flex gap-3">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a todo..."
            className="min-w-0 flex-1 rounded-lg border border-white/20 bg-black px-4 py-3 text-white placeholder-gray-500 outline-none transition-all duration-300 focus:border-[#ff5f1f] focus:shadow-[0_0_12px_rgba(255,95,31,0.25)]"
          />

          <button
            type="submit"
            disabled={loading || !text.trim()}
            className="rounded-lg bg-[#ff5f1f] px-5 py-3 font-semibold text-black shadow-[0_0_12px_rgba(255,95,31,0.4)] transition-all duration-300 hover:bg-[#ff7a45] hover:shadow-[0_0_22px_rgba(255,95,31,0.7)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Adding..." : "Add"}
          </button>
        </form>

        {/* Todo List */}
        <ul className="space-y-3">
          {todos.map((todo) => (
            <li
              key={todo._id}
              className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#111111] px-4 py-3 transition-all duration-300 hover:border-[#ff5f1f]/50 hover:shadow-[0_0_12px_rgba(255,95,31,0.12)]"
            >
              <span className="min-w-0 break-words text-gray-200">
                {todo.text}
              </span>

              <button
                onClick={() => deleteTodo(todo._id)}
                className="shrink-0 rounded-md border border-[#ff5f1f]/70 px-3 py-1.5 text-sm font-medium text-[#ff5f1f] transition-all duration-300 hover:bg-[#ff5f1f] hover:text-black hover:shadow-[0_0_12px_rgba(255,95,31,0.5)]"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>

        {todos.length === 0 && (
          <p className="mt-6 text-center text-sm text-gray-500">
            No todos yet. Add your first task!
          </p>
        )}
      </div>
    </main>
  );
}
