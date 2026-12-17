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

// Prices of models that are not offered in Settings but can still answer a call:
// on a refusal, the API's fallback may hand the request to one of these.
const OTHER_PRICES = {
  'claude-fable-5-1': [10, 50], 'claude-fable-5': [10, 50], 'claude-opus-4-7': [5, 25],
  'claude-opus-4-6': [5, 25], 'claude-haiku-4-5': [1, 5],
};
// Cache reads cost a fraction of the input price: 0.025x on Fable 5.2 / 5.1,
// 0.05x on Opus 5.5 and Sonnet 5.5, 0.1x elsewhere. Cache writes cost 1.25x input.
const CACHE_READ = { 'claude-fable-5-2': 0.025, 'claude-fable-5-1': 0.025, 'claude-opus-5-5': 0.05, 'claude-sonnet-5-5': 0.05 };
// Claude Haiku 5.5 is priced per request by prompt length (input plus cache reads
// and writes): over 100,000 tokens, the whole request pays these prices.
const HAIKU_LONG = { over: 100000, input: 0.5, output: 2.5 };
export function priceOf(id) {
  const m = findModel(id);
  if (m) return { input: m.input, output: m.output };
  const p = OTHER_PRICES[id];
  return p ? { input: p[0], output: p[1] } : null;
}
// Approximate USD cost from token and search counts, at list prices (prices
// checked 2026-12-16). Returns null for a model with no known price.
// Give it the usage of ONE request: Haiku 5.5's price depends on each request's
// prompt length, so a total across several requests is priced as if every one
// of them was over the threshold, which can overstate it.
export function costOf(id, u) {
  let p = priceOf(id); if (!p || !u) return null;
  const prompt = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
  if (id === 'claude-haiku-5-5' && prompt > HAIKU_LONG.over) p = HAIKU_LONG;
  const read = CACHE_READ[id] || 0.1;
  return ((u.input_tokens || 0) * p.input + (u.output_tokens || 0) * p.output
    + (u.cache_read_input_tokens || 0) * p.input * read + (u.cache_creation_input_tokens || 0) * p.input * 1.25) / 1e6
    + (u.web_search_requests || 0) * SEARCH_FEE;
}
