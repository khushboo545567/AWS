"use client";

import { useMemo, useState } from "react";

const STATUSES = ["Reading", "Finished", "Want to read"];
const COLORS = [
  "#2F5D50",
  "#B5533C",
  "#3E5C8A",
  "#7A4E7E",
  "#C58B1B",
  "#44484F",
];

const SEED = [
  {
    id: 1,
    title: "The Left Hand of Darkness",
    author: "Ursula K. Le Guin",
    status: "Finished",
    color: COLORS[2],
  },
  {
    id: 2,
    title: "Braiding Sweetgrass",
    author: "Robin Wall Kimmerer",
    status: "Reading",
    color: COLORS[0],
  },
  {
    id: 3,
    title: "Piranesi",
    author: "Susanna Clarke",
    status: "Want to read",
    color: COLORS[3],
  },
  {
    id: 4,
    title: "A Psalm for the Wild-Built",
    author: "Becky Chambers",
    status: "Finished",
    color: COLORS[4],
  },
  {
    id: 5,
    title: "Kindred",
    author: "Octavia E. Butler",
    status: "Want to read",
    color: COLORS[1],
  },
];

// Gives every book a stable, slightly different size so the shelf looks natural.
function spineSize(book) {
  const seed = [...book.title].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return { height: 170 + (seed % 70), width: 46 + (seed % 3) * 8 };
}

export default function Home() {
  const [books, setBooks] = useState(SEED);
  const [filter, setFilter] = useState("All");
  const [selectedId, setSelectedId] = useState(null);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [status, setStatus] = useState(STATUSES[2]);
  const [color, setColor] = useState(COLORS[0]);

  const visible = useMemo(
    () => (filter === "All" ? books : books.filter((b) => b.status === filter)),
    [books, filter],
  );
  const selected = books.find((b) => b.id === selectedId) || null;
  const finishedCount = books.filter((b) => b.status === "Finished").length;

  function addBook(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const book = {
      id: Date.now(),
      title: title.trim(),
      author: author.trim() || "Unknown author",
      status,
      color,
    };
    setBooks([...books, book]);
    setSelectedId(book.id);
    setTitle("");
    setAuthor("");
  }

  function updateStatus(id, next) {
    setBooks(books.map((b) => (b.id === id ? { ...b, status: next } : b)));
  }

  function removeBook(id) {
    setBooks(books.filter((b) => b.id !== id));
    setSelectedId(null);
  }

  return (
    <main className="page">
      <header className="masthead">
        <h1>Shelf</h1>
        <p>
          {books.length} {books.length === 1 ? "book" : "books"} on the shelf,{" "}
          {finishedCount} finished.
        </p>
      </header>

      <div className="tabs" role="tablist" aria-label="Filter by status">
        {["All", ...STATUSES].map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={filter === s}
            className={filter === s ? "tab active" : "tab"}
            onClick={() => setFilter(s)}
          >
            {s}
          </button>
        ))}
      </div>

      <section className="shelf" aria-label="Your books">
        <div className="books">
          {visible.length === 0 && (
            <p className="empty">
              Nothing here yet. Add a book below to start this shelf.
            </p>
          )}
          {visible.map((book) => {
            const { height, width } = spineSize(book);
            return (
              <button
                key={book.id}
                className={book.id === selectedId ? "spine selected" : "spine"}
                style={{ height, width, background: book.color }}
                onClick={() =>
                  setSelectedId(book.id === selectedId ? null : book.id)
                }
                aria-label={`${book.title} by ${book.author}, ${book.status}`}
                aria-pressed={book.id === selectedId}
              >
                {book.status === "Finished" && (
                  <span className="band" aria-hidden="true" />
                )}
                <span className="spine-title">{book.title}</span>
              </button>
            );
          })}
        </div>
        <div className="plank" />
      </section>

      <section className="detail" aria-live="polite">
        {selected ? (
          <>
            <div>
              <h2>{selected.title}</h2>
              <p className="by">{selected.author}</p>
            </div>
            <div className="detail-actions">
              <label>
                Status
                <select
                  value={selected.status}
                  onChange={(e) => updateStatus(selected.id, e.target.value)}
                >
                  {STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <button className="ghost" onClick={() => removeBook(selected.id)}>
                Remove from shelf
              </button>
            </div>
          </>
        ) : (
          <p className="by">Select a book on the shelf to see its details.</p>
        )}
      </section>

      <form className="add" onSubmit={addBook}>
        <h2>Add a book</h2>
        <div className="fields">
          <label>
            Title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Book title"
              required
            />
          </label>
          <label>
            Author
            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author name"
            />
          </label>
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="swatch-row">
          <span id="cover-label">Spine color</span>
          <div
            className="swatches"
            role="radiogroup"
            aria-labelledby="cover-label"
          >
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                role="radio"
                aria-checked={color === c}
                aria-label={`Color ${c}`}
                className={color === c ? "swatch on" : "swatch"}
                style={{ background: c }}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </div>
        <button type="submit" className="primary">
          Add to shelf
        </button>
      </form>
    </main>
  );
}
