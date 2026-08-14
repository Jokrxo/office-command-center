/** Twice-monthly claim payment cycles: the 15th and the last day of each month. */

export function paymentDueDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const day = d.getDate();
  if (day <= 15) {
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), 15)).toISOString().slice(0, 10);
  }
  return new Date(Date.UTC(d.getFullYear(), d.getMonth() + 1, 0)).toISOString().slice(0, 10);
}

export function currentCycleDue(now = new Date()): string {
  return paymentDueDate(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10),
  );
}

export function cycleLabel(due: string | null): string {
  if (!due) return "—";
  const d = new Date(due + "T00:00:00");
  const isMid = d.getDate() === 15;
  return `${isMid ? "Mid-month" : "Month-end"} · ${d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })}`;
}

export function daysUntil(due: string | null): number | null {
  if (!due) return null;
  const ms = new Date(due + "T00:00:00").getTime() - new Date(new Date().toDateString()).getTime();
  return Math.round(ms / 86400000);
}

export function money(n: number | null | undefined): string {
  return `R ${(n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
