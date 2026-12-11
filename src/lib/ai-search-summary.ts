export function aiSearchSummary({
  considered, rated, strong, verified, cached,
}: { considered: number; rated?: number; strong: number; verified: boolean; cached?: boolean }): string {
  const reviewed = rated ?? (verified ? considered : 0);
  const count = (n: number) => n === 1 ? '1 GitHub repo' : n + ' GitHub repos';
  const matches = strong === 1 ? '1 strong match' : strong + ' strong matches';
  const summary = reviewed === 0
    ? count(considered) + ' found' + (considered ? ' · Not rated' : '')
    : reviewed === considered
      ? 'AI rated ' + count(reviewed) + ' · ' + matches
      : count(considered) + ' found · AI rated ' + reviewed + ' · ' + matches;
  return summary + (cached ? ' · From cache' : '');
}