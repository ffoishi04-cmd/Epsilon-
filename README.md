# Epsilon

Basic React (Vite) frontend and Express backend.

## Structure

- `client/` — React frontend (Vite, port `5173`, proxies `/api` to `http://localhost:5001`)
- `server/` — Express backend (port `5001`)

## Getting Started

Install dependencies in root, `server/`, and `client/`:

```bash
npm install
npm install --prefix server
npm install --prefix client
```

Run both frontend and backend in development:

```bash
npm run dev
```

Or run them separately:

```bash
npm run dev:server
npm run dev:client
```

