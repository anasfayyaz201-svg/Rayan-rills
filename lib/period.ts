// Formats a Date as a human-readable billing period label, e.g. "August 2026".
// Used to identify which month a recurring fee voucher belongs to, so bulk
// monthly generation can safely skip a student+fee-structure combo that
// already has a voucher for that period instead of creating a duplicate.
export function formatPeriod(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}
