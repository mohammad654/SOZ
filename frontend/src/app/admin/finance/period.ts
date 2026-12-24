/** The period the finance screens work in: this year so far, unless the owner picks another. */
export interface Period {
  from: string;
  to: string;
}

export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function thisYear(today = new Date()): Period {
  return { from: `${today.getFullYear()}-01-01`, to: isoDay(today) };
}
