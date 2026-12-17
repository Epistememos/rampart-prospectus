# Rampart Prospectus

A web app for Rampart Purchasing's sales team. For each prospect it:

1. **Researches the company** with Claude (web search and web fetch): headcount, sites, fleet, shipping, current vendors, ownership, leaders and recent news. Every fact comes with a source link and a verbatim quote.
2. **Checks the sources itself.** The server opens every cited page and looks for the quote, so each fact shows "Quote found on the page", "Close match", "Quote not on the page" or "Page could not be opened". Reps can then mark facts checked or reject them. Rejected facts stop counting.
3. **Prices the deal** from that client's savings rules: expected savings (with conservative and stretch cases), the client's one-time investment (staff time plus switching costs; Rampart itself charges members nothing) and payback.
4. **Keeps savings rules per client, with versions.** A rep writes an instruction in plain words ("parcel spend is $240k with UPS; leave uniforms out until June 2027"). Claude drafts the exact edits, the rep checks a before/after table, and saving creates a new numbered version that stores the instruction, who made it and when. Any version can be put back in use. Rules can also be edited, imported or downloaded as a JSON file.
5. **Builds the integration workflow** (phases, owners, stakeholders, risks, first email) and a **proposal** to copy or download as Markdown.

The numbers are calculated in code from the rules ([public/shared.js](public/shared.js)), never by the model, so every figure can be traced to a rule.

## Run it

Requires Node.js 22.13 or later (it uses the built-in `node:sqlite`).

```bash
npm install
cp .env.example .env     # then fill it in
npm start                # http://localhost:3000
```

Credentials for Claude: `ant auth login` (browser sign-in to a Claude Console account), or set `ANTHROPIC_API_KEY` in `.env`.

With `APP_PASSWORD` empty the app has no sign-in and only listens on this computer. To share it with the team, set `APP_PASSWORD` (everyone), optionally `ADMIN_PASSWORD` (may also change the team rulebook), and a long random `SESSION_SECRET`, then host it behind HTTPS (set `TRUST_PROXY=1` behind a reverse proxy). Data lives in one SQLite file, `data/deal-desk.db` by default: back it up.

## Costs

The **Settings** page (admins only) chooses the Claude model for due diligence and the one for workflows and rule drafts, and caps the web searches and page fetches one research run may use (by default Claude Sonnet 5.5, 15 searches and 12 fetches). The caps hold across the whole run, including when a long run pauses and continues. The page lists only models that support everything the app sends ([lib/models.js](lib/models.js)) and marks those your API key cannot use. Until settings are saved, `CLAUDE_MODEL` (if set) is used for everything. With the defaults, expect one to two dollars per research run; each run shows its model, searches, tokens and approximate cost on the Due diligence tab; the token and search counts of each run are stored with it. Workflows and rule drafts are single calls without search, costing cents. Requests use server-side refusal fallback (`fallbacks: "default"`): if the model declines on policy grounds, the API retries on its default fallback model.

## Files

- [server.js](server.js): HTTP API and static files
- [lib/claude.js](lib/claude.js): Claude calls (research, workflow, rule drafts) and the research caps
- [lib/models.js](lib/models.js): the Claude models the app can use, with prices and default limits
- [lib/verify.js](lib/verify.js): opens cited pages and checks quotes; refuses private network addresses
- [lib/db.js](lib/db.js): SQLite schema and queries
- [lib/jobs.js](lib/jobs.js): background jobs for long research runs
- [lib/auth.js](lib/auth.js): shared-password sign-in
- [public/](public/): the browser app; `shared.js` is used by both server and browser
