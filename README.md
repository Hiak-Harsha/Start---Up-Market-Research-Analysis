# MarketLens — Start-Up Market Research Analysis

MarketLens is an AI-powered startup market research platform built with **React + Vite** and **Node.js / Express**. Given a startup idea, target region, and customer segment, the agent runs **4 parallel live web research tracks** using the **Tavily Search API** and synthesizes the findings via **Google Gemini** (or **OpenRouter** free routing) into an interactive analytics dashboard, follow-up analyst chat, and exportable PDF report.

---

## Architecture

```mermaid
flowchart LR
    UI["React + Vite Frontend (:5173)"] -- "/api/* proxy" --> API["Express Server (:3001)\nHelmet + CORS + Rate Limit"]
    API -- "POST /api/research (4 parallel queries)" --> Tavily["Tavily Search API\n(Market, Competitors, Pain, VC)"]
    Tavily -- "Live web snippets + answers" --> LLM["AI Synthesis (aiService.js)\nGemini Flash Fallback / OpenRouter Free"]
    API -- "POST /api/chat (Report + Question)" --> LLM
    LLM -- "Structured JSON Report / Chat Answer" --> UI
```

---

## Key Features

### 1. Autonomous 4-Track Research Agent (`POST /api/research`)
When you submit a startup idea, target region, and customer segment, the backend launches four concurrent `advanced` Tavily searches:
- **Market Sizing:** TAM, SAM, SOM, CAGR growth rate, current vs. projected market size, and key drivers.
- **Competitor Landscape:** 4–6 real competitors with pricing models, estimated market share (`marketShare`), strengths, weaknesses, funding, and user base.
- **Customer Pain Points:** Ranked pain points with frequency percentages, severity (`high` / `medium` / `low`), problem details, and product opportunities.
- **Investor Signals & Entry Strategy:** Recent VC/funding activity, hot topics, market sentiment (`bullish` / `neutral` / `bearish`), 12-month phased GTM timeline, channels, and risk factors.

### 2. Regional Currency Adaptation & Programmatic Confidence Score
- **Localized Financials:** Prompts enforce matching financial values (TAM, SAM, pricing, buyer budget) to the target region's currency and formatting (e.g., `₹` and Lakhs/Crores for India).
- **Data-Backed Confidence Score (`0–100%`):** Calculated server-side from actual Tavily retrieval depth rather than LLM estimation:
  - Up to `50` points for number of retrieved sources (`sourceCount / 16 * 50`)
  - Up to `20` points for Tavily synthesized track answers (`5` pts per track with `> 50` chars)
  - Up to `30` points for combined source content depth (`combinedContent.length / 5000 * 30`)

### 3. Interactive Dashboard & Analytics
- **4 Dashboard Tabs:** `Overview`, `Competitors`, `Market & Pain`, and `Strategy`, backed by **Recharts** visualizations and expandable detail rows.
- **Follow-Up AI Analyst Chat (`POST /api/chat`):** Ask unlimited contextual questions grounded in your generated report (up to `6,000` chars of report context).
- **PDF Export:** One-click full-dashboard export via `html2canvas` + `jsPDF` (`v4.2+`).
- **Browser History & Waiting Minigame:** Saves up to the 10 most recent reports in `localStorage` (`ml_reports` / `ml_latest`) and includes a compact *"Grab Market Share"* minigame (`/play`) while reports generate.

---

## Frontend Routes

| Route | Page | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `/` | `HomePage` | Public | Product landing page, workflow overview, and KPI preview |
| `/research` | `ResearchPage` | Protected | Idea/region/segment form, animated 5-stage progress tracker, inline minigame |
| `/dashboard` | `DashboardPage` | Protected | Full interactive report (or built-in India HR-tech sample report), charts, PDF export, AI chat |
| `/history` | `HistoryPage` | Protected | View, reload, or delete locally saved reports |
| `/play` | `MinigamePage` | Public | Standalone 30-second startup market-share minigame |
| `/login`, `/signup` | `LoginPage`, `SignupPage` | Public | Client-side session management (`AuthContext` via `localStorage`) |

---

## Backend API Reference

| Endpoint | Rate Limit | Request Body / Response |
| :--- | :--- | :--- |
| `GET /health` | — | Returns `{ status, timestamp, env: { gemini, openrouter, tavily } }` |
| `POST /api/research` | `10` req / hour per IP | Body: `{ idea (10–500), region (2–100), segment (2–200) }` → Returns `{ report }` |
| `POST /api/chat` | `60` req / hour per IP | Body: `{ question (3–500), report }` → Returns `{ answer }` |

---

## Project Structure

```text
market-research-agent/
├── .gitignore
├── README.md
└── market/
    ├── index.html
    ├── package.json              # React 18, Vite 5, Recharts, jsPDF, html2canvas, Lucide
    ├── vite.config.js            # Proxies /api -> http://localhost:3001
    ├── src/
    │   ├── App.jsx               # Router & protected route layout
    │   ├── index.css             # Design tokens (Outfit + Instrument Serif + JetBrains Mono)
    │   ├── components/           # Navbar, ProtectedRoute, SplashScreen
    │   ├── contexts/             # AuthContext
    │   ├── pages/                # Home, Research, Dashboard, History, Minigame, Login, Signup
    │   └── utils/                # api.js, export.js (PDF export)
    └── Backend/
        ├── .env.example          # Environment variable template
        ├── package.json          # Express 4, Helmet 8, CORS, dotenv, Axios
        ├── server.js             # Express app, Helmet headers, CORS, rate limiter, /health
        ├── routes/
        │   ├── research.js       # 4-track Tavily search + JSON synthesis + confidenceScore
        │   └── chat.js           # Follow-up analyst Q&A endpoint
        ├── services/
        │   ├── aiService.js      # Shared Gemini fallback + OpenRouter free LLM client & error mapper
        │   └── searchService.js  # Standalone Tavily search helper
        └── utils/
            └── prompts.js        # Prompt builders
```

---

## Getting Started

### Prerequisites
- **Node.js** `18+` and **npm**
- A **Tavily API key** ([app.tavily.com](https://app.tavily.com/home) — free tier includes 1,000 credits/month)
- A **Google Gemini API key** ([aistudio.google.com](https://aistudio.google.com/)) or an **OpenRouter API key** ([openrouter.ai/keys](https://openrouter.ai/keys) — uses `openrouter/free`)

### 1. Configure Backend Environment

Copy `market/Backend/.env.example` to `market/Backend/.env` and fill in your keys:

```env
PORT=3001
GEMINI_API_KEY=your_gemini_api_key_here
# Optional fallback if GEMINI_API_KEY is not set:
OPENROUTER_API_KEY=your_openrouter_api_key_here
TAVILY_API_KEY=your_tavily_api_key_here
```

- When `GEMINI_API_KEY` is present, `aiService.js` queries Google's OpenAI-compatible Gemini endpoint with automatic model fallback (`gemini-flash-lite-latest` → `gemini-flash-latest` → `gemini-3.8-flash`) on `404`, `429`, or `503` responses (or you can pin a model with `GEMINI_MODEL`).
- When `GEMINI_API_KEY` is omitted, it falls back to `OPENROUTER_API_KEY` using `openrouter/free`.

### 2. Install & Run the Backend

```bash
cd market/Backend
npm install
npm start       # or `npm run dev` with nodemon
```

The API listens on `http://localhost:3001`. Check `http://localhost:3001/health` to confirm environment keys are loaded.

### 3. Install & Run the Frontend

```bash
cd market
npm install
npm run dev
```

Open **http://localhost:5173**. All `/api/*` calls are automatically proxied to `http://localhost:3001` via `vite.config.js`.

### 4. Production Build

```bash
cd market
npm run build
npm run preview
```

---

## Security Notes

- **HTTP Security Headers:** Express uses `helmet` middleware (`Content-Security-Policy`, `X-Frame-Options`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`).
- **Rate Limiting & Payload Bounds:** JSON body limit is capped at `50kb`; `/api/research` is limited to `10` requests/hour and `/api/chat` to `60` requests/hour per IP.
- **Secrets Protection:** `.gitignore` excludes `.env`, `node_modules/`, and `dist/` so API keys remain local and are never committed.
- **PDF Dependency Hardening:** Uses `jspdf@^4.2.1` to address upstream PDF/Acroform injection advisories (`CVE-2026-25755`, `CVE-2026-25940`).

---

## License

MIT License — see [LICENSE](LICENSE) for details.
