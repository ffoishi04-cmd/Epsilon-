import { useEffect, useState } from 'react';

function App() {
  const [health, setHealth] = useState(null);
  const [items, setItems] = useState([]);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadInitialData() {
      try {
        const [healthRes, itemsRes] = await Promise.all([
          fetch('/api/health'),
          fetch('/api/items'),
        ]);
        if (!healthRes.ok || !itemsRes.ok) {
          throw new Error('Failed to reach backend API');
        }
        setHealth(await healthRes.json());
        setItems(await itemsRes.json());
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadInitialData();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      setError('');
      const res = await fetch('/api/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to add item');
      }
      const created = await res.json();
      setItems((prev) => [...prev, created]);
      setTitle('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="container">
      <header className="header">
        <h1>Epsilon</h1>
        <span className={`badge ${health?.status === 'ok' ? 'ok' : 'offline'}`}>
          API: {health?.status === 'ok' ? 'Connected' : 'Disconnected'}
        </span>
      </header>

      <form onSubmit={handleSubmit} className="form">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a new item..."
          aria-label="New item title"
        />
        <button type="submit">Add</button>
      </form>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <p className="muted">Loading items...</p>
      ) : (
        <ul className="list">
          {items.map((item) => (
            <li key={item.id} className="list-item">
              <span>{item.title}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export default App;

