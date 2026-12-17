// Claude models the deal desk can use. Every model here supports what the app
// sends: the 2026 web search and web fetch tools, the effort setting, adaptive
// thinking and structured outputs. Older models do not, so they are left out.
// Prices are USD per million tokens on the Claude API, checked 2026-12-16.
// fallback: the model accepts server-side refusal fallback (fallbacks: "default").
export const MODELS = [
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', input: 2, output: 10, fallback: true, note: 'Recommended. Fast and capable, at half the price of Opus 5.5.' },
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', input: 4, output: 20, fallback: true, note: 'The current Opus. More thorough on hard research, at about twice the cost of Sonnet 5.5.' },
  { id: 'claude-fable-5-2', name: 'Claude Fable 5.2', input: 8, output: 40, fallback: true, note: "Anthropic's most capable model. Slowest and most expensive. Not available to organizations on zero data retention." },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', input: 0.1, output: 0.5, fallback: false, note: 'Cheapest and fastest, with less judgment. Requests over 100k tokens cost $0.50 / $2.50, and research runs often go past that.' },
  { id: 'claude-opus-5', name: 'Claude Opus 5', input: 5, output: 25, fallback: true, note: 'The previous Opus.' },
  { id: 'claude-sonnet-5', name: 'Claude Sonnet 5', input: 2, output: 10, fallback: false, note: 'The previous Sonnet.' },
  { id: 'claude-opus-4-8', name: 'Claude Opus 4.8', input: 5, output: 25, fallback: false, note: 'An older Opus.' },
  { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6', input: 3, output: 15, fallback: false, note: 'An older Sonnet.' },
];
export const DEFAULT_MODEL = 'claude-sonnet-5-5';
export const SEARCH_FEE = 0.01; // USD per web search; web fetch has no fee beyond tokens
export const LIMITS = { searches: { min: 1, max: 50, def: 15 }, fetches: { min: 0, max: 40, def: 12 } };
export const findModel = (id) => MODELS.find((m) => m.id === id);
