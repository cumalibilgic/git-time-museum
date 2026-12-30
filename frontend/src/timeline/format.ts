const DATE = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

export function formatDate(iso: string): string {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? 'Unknown date' : DATE.format(time);
}

export const shortId = (id: string): string => id.slice(0, 7);
