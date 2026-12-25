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

/** The month that is running, from its first day up to today. */
export function thisMonth(today = new Date()): Period {
  const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  return { from: `${month}-01`, to: isoDay(today) };
}
