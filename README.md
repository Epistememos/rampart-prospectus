# Rampart Prospectus

Prospect research and deal pricing for Rampart Purchasing's sales team.

```mermaid
flowchart LR
    A["Add a prospect"] --> B["Research<br/>Claude searches the web"]
    B --> C["Check sources<br/>every quote found on its page"]
    C --> D["Price the deal<br/>savings · investment · payback"]
    R[("Client's savings rules<br/>versioned")] --> D
    K[("Rampart knowledge<br/>knowledge/rampart.md")] --> E
    D --> E["Approach + workflow<br/>+ proposal, sourced"]
    B -. "on request" .-> G["Relationships<br/>3D graph of linked prospects"]
```

## What it does

- **Researches** headcount, sites, fleet, vendors, leaders and news. Every fact has a source link and a quote.
- **Checks** each source page for the quote. Reps mark facts checked or reject them.
- **Prices** the deal from the client's savings rules and the company's own drivers: industry, headcount, sites and fleet. The numbers are calculated in code, never by the AI.
- **Justifies** every figure: click savings, investment or payback to see the formula, each input and its source. Claude's own estimate sits alongside as a cross-check, and big disagreements are flagged.
- **Updates rules** from plain words ("parcel spend is $240k with UPS"). You approve the edits, and each change is saved as a new version.
- **Knows Rampart**: a deep analysis of Rampart (model, terms, categories, industries, member results, buyers, objections, competitors) lives in [knowledge/rampart.md](knowledge/rampart.md) and shows on the **Rampart knowledge** page.
- **Plans the approach** from that knowledge and the research: the angle, why now, categories to lead with, matching member results, likely objections and questions for the intro call. Every point links to the knowledge section or research fact it rests on.
- **Drafts** the integration workflow, a first email and a proposal.
- **Links prospects** on request: a prospect's **Relations** tab compares it with every other prospect in the database (ownership, shared owners or leaders, supply, partnerships, mergers). Links are suggestions until a rep confirms them, and the **Relationships** page shows them all as a 3D graph; click a link to see the relationship and its evidence. Nothing is checked automatically.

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
| Approach and workflow, or rule draft | A few cents |
| Relations check | Under a cent on Haiku 5.5 |

Admins pick the Claude model and cap web searches per run on the **Settings** page. The **API costs** page lists every Claude call with its cost, with totals for the month, and downloads as CSV.

## Code map

| File | Role |
|---|---|
| [server.js](server.js) | Web server and API |
| [lib/claude.js](lib/claude.js) | Claude calls and research caps |
| [lib/models.js](lib/models.js) | Models the app can use, with prices |
| [lib/knowledge.js](lib/knowledge.js) | Reads the Rampart knowledge file; swap it here for the ontology |
| [knowledge/rampart.md](knowledge/rampart.md) | The Rampart analysis. Edit freely, keep the `{#id}` section ids |
| [lib/verify.js](lib/verify.js) | Checks quotes against source pages |
| [lib/db.js](lib/db.js) | Database (SQLite) |
| [public/](public/) | The browser app |
| [public/graph3d.js](public/graph3d.js) | The 3D relationship graph (no libraries) |

## Credits

The hero painting is John Trumbull's *The Death of General Mercer at the Battle of Princeton, January 3, 1777* (c. 1789–1831), Yale University Art Gallery, public domain. It lives in [public/art/](public/art/).
