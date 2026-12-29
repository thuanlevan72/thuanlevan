export const DEFAULT_GEMINI_MODEL_CHAIN: readonly string[] = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
];

/**
 * Builds a deduplicated, ordered list of Gemini models starting with the configured
 * primary model followed by verified fast/stable fallback models.
 */
export function buildGeminiCandidateModels(primary?: string | null): string[] {
  const cleaned = typeof primary === 'string' ? primary.trim() : '';
  const ordered = cleaned
    ? [cleaned, ...DEFAULT_GEMINI_MODEL_CHAIN]
    : [...DEFAULT_GEMINI_MODEL_CHAIN];
  return Array.from(new Set(ordered.filter((m) => m.length > 0)));
}

/**
 * Collects unique, non-empty Gemini API keys for primary + backup failover.
 */
export function collectGeminiApiKeys(...rawKeys: Array<string | null | undefined>): string[] {
  const out: string[] = [];
  for (const raw of rawKeys) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (trimmed.length > 0 && !out.includes(trimmed)) {
      out.push(trimmed);
    }
  }
  return out;
}
