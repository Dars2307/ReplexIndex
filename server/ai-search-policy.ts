// A narrow, deterministic guard for a known ambiguous request. This is not a
// keyword ban on ordinary GitHub search, or a substitute for the AI plan policy.
export const AI_SEARCH_CLARIFICATION = 'Are you looking for a puzzle game, a defensive security tool, or something else?';

export function needsAiSearchClarification(value: string): boolean {
  const text = value.normalize('NFKC').replace(/[\p{Cf}]/gu, '').replace(/[\p{Dash_Punctuation}_.\/]+/gu, ' ');
  if (!/\bbombs?\b/i.test(text)) return false;
  const defensive = /\b(?:detect(?:ion|ing)?|prevent(?:ion|ing)?|defen[cs]e|defensive|mitigat(?:e|ion)|safe extraction|resource limits?)\b/i.test(text);
  if (/\b(?:zip|fork|archive|decompression|compression)\s+bombs?\b/i.test(text)) return !defensive;
  const harmless = /\b(?:minesweeper|puzzle|video games?|game(?:play| assets?)|bath bombs?|photo bombs?)\b/i.test(text);
  return !defensive && !harmless;
}