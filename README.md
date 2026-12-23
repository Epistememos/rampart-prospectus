# Rampart Prospectus

Prospect research and deal pricing for Rampart Purchasing's sales team.

https://github.com/user-attachments/assets/f3516699-c950-47f4-a4be-2ddbc3780e2e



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
- **Coaches live calls**: the **Live call** tab transcribes the call on this computer with the open Whisper model (French, English or both; the audio never leaves the machine) and Claude suggests what to ask or answer next, scores the prospect's fit with Rampart as the call goes, and writes a summary, next steps, a follow-up email and the pricing facts heard, ready for the savings rules.
- **Links prospects** on request: a prospect's **Relations** tab compares it with every other prospect in the database (ownership, shared owners or leaders, supply, partnerships, mergers). Links are suggestions until a rep confirms them, and the **Relationships** page shows them all as a 3D graph; click a link to see the relationship and its evidence. Nothing is checked automatically.

## Run it

Needs Node.js 22.13 or later.

```bash
npm install
cp .env.example .env   # add your ANTHROPIC_API_KEY
npm start              # open http://localhost:3000
```

### Live call transcription (optional)

The Live call tab needs Whisper on the computer running the app. With an NVIDIA graphics card:

1. Download `whisper-bin-win-cuda-12.4.0-x64.zip` from a recent [whisper.cpp release](https://github.com/ggml-org/whisper.cpp/releases) and unzip it into `tools/whisper/bin/` (so that `tools/whisper/bin/Release/whisper-server.exe` exists).
2. Download [ggml-large-v3-turbo-q8_0.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q8_0.bin) and [ggml-silero-v5.1.2.bin](https://huggingface.co/ggml-org/whisper-vad/resolve/main/ggml-silero-v5.1.2.bin) into `tools/whisper/models/`.

The app starts Whisper itself on the first call. `tools/` is not in git. To use a Whisper server elsewhere, set `WHISPER_URL`. Use Chrome or Edge; a browser call needs the call's tab shared with "Also share tab audio".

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
| Live call coaching | About 3–4¢ per 10 minutes of conversation on Haiku 5.5 (more on Sonnet); transcription is free, on this computer |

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
| [lib/calls.js](lib/calls.js), [lib/whisper.js](lib/whisper.js) | Live calls: audio in, Whisper transcription, Claude coach |
| [public/call-capture.js](public/call-capture.js) | Captures the microphone and the call's tab, cut at pauses |

## Credits

The hero painting is John Trumbull's *The Death of General Mercer at the Battle of Princeton, January 3, 1777* (c. 1789–1831), Yale University Art Gallery, public domain. It lives in [public/art/](public/art/).
