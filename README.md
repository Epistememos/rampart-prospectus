# Rampart Prospectus

Prospect research and deal pricing for Rampart Purchasing's sales team.

```mermaid
flowchart LR
    A["Add a prospect"] --> B["Research<br/>Claude searches the web"]
    B --> C["Check sources<br/>every quote found on its page"]
    C --> D["Price the deal<br/>savings · investment · payback"]
    R[("Client's savings rules<br/>versioned")] --> D
    D --> E["Workflow + proposal<br/>ready to send"]
```

## What it does

- **Researches** headcount, sites, fleet, vendors, leaders and news. Every fact has a source link and a quote.
- **Checks** each source page for the quote. Reps mark facts checked or reject them.
- **Prices** the deal from the client's savings rules and the company's own drivers: industry, headcount, sites and fleet. The numbers are calculated in code, never by the AI.
- **Justifies** every figure: click savings, investment or payback to see the formula, each input and its source. Claude's own estimate sits alongside as a cross-check, and big disagreements are flagged.
- **Updates rules** from plain words ("parcel spend is $240k with UPS"). You approve the edits, and each change is saved as a new version.
- **Drafts** the integration workflow, a first email and a proposal.

## Run it

Needs Node.js 22.13 or later.

```bash
npm install
cp .env.example .env   # add your ANTHROPIC_API_KEY
npm start              # open http://localhost:3000
```

## Share it with the team

Without a password, the app only opens on your own computer. To share it, set these in `.env` and host it behind HTTPS:

| Setting | What it does |
|---|---|
| `APP_PASSWORD` | Turns on sign-in for everyone |
| `ADMIN_PASSWORD` | Also lets that person change Settings and the team rulebook |
| `SESSION_SECRET` | A long random string, so sign-ins survive restarts |
| `TRUST_PROXY=1` | Set this when a reverse proxy handles HTTPS |

All data lives in one file, `data/deal-desk.db`. Back it up.

## Cost

| Action | Typical cost (Claude Sonnet 5.5) |
|---|---|
| Research one prospect | $1–2 |
| Workflow or rule draft | A few cents |

Admins pick the Claude model and cap web searches per run on the **Settings** page. The **API costs** page lists every Claude call with its cost, with totals for the month, and downloads as CSV.

## Code map

| File | Role |
|---|---|
| [server.js](server.js) | Web server and API |
| [lib/claude.js](lib/claude.js) | Claude calls and research caps |
| [lib/models.js](lib/models.js) | Models the app can use, with prices |
| [lib/verify.js](lib/verify.js) | Checks quotes against source pages |
| [lib/db.js](lib/db.js) | Database (SQLite) |
| [public/](public/) | The browser app |
