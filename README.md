# MR Kanaku Finance

MR Kanaku is a React and Vite personal finance app with an Express backend. The app includes dashboards, transactions, budgets, savings goals, an AI advisor, and an Indian stock watchlist with quote and price-history views.

## Run locally

Install dependencies in the project root and in `backend/`, then start the two development servers in separate terminals:

```sh
npm run dev
npm run server
```

The frontend runs at `http://localhost:5173`; the backend runs at `http://localhost:5000`.

## Stock market data

Stock search, quotes, and historical prices use the Twelve Data API. Create an API key, copy `backend/.env.example` to `backend/.env`, and set:

```env
TWELVE_DATA_API_KEY=your_api_key
```

Restart the backend after adding the key. The key stays in the backend and is not sent to the browser. Data availability and delay depend on the provider account and exchange. See the [Twelve Data API documentation](https://twelvedata.com/docs).

## Other configuration

- `GEMINI_API_KEY` enables AI advisor responses.
- `MONGODB_URI` configures MongoDB. The current finance records and stock watchlist are stored in browser `localStorage`.
- `VITE_API_URL` can override the frontend API base URL; the default is `http://localhost:5000/api`.

## Scripts

- `npm run dev` — run the Vite development server
- `npm run server` — run the backend in watch mode
- `npm run build` — build the frontend
- `npm run lint` — lint frontend code
- `npm run build --prefix backend` — compile the backend
