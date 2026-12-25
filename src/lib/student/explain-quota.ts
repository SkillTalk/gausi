/** Daily AI explanation cap per verified student. Override with EXPLAIN_DAILY_LIMIT. */
export function explainDailyLimit(): number {
  const raw = Number(process.env.EXPLAIN_DAILY_LIMIT ?? 20);
  if (!Number.isFinite(raw) || raw < 1) return 20;
  return Math.floor(raw);
}

/** Calendar day in Asia/Kolkata, formatted YYYY-MM-DD. */
export function explainDayKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
