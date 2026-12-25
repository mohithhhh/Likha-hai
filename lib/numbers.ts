/** Finds the numbers written in a line: "Rs. 10,50,000" -> 1050000, "10.5 lakh" -> 1050000. */
export function numbersIn(text: string): number[] {
  const scale: Record<string, number> = { lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, crore: 1e7, crores: 1e7 };
  return [...text.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|crores?)?/gi)].map((match) =>
    Math.round(Number(match[1].replace(/,/g, "")) * (scale[match[2]?.toLowerCase()] ?? 1) * 100) / 100,
  );
}

export function near(a: number, b: number, tolerance = 0): boolean {
  return Math.abs(a - b) <= Math.abs(b) * tolerance + 1e-9;
}

/** Indian digit grouping: 1000000 -> ₹10,00,000. */
export function rupees(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/** Short form for large amounts: 1000000 -> ₹10 lakh. */
export function shortRupees(amount: number): string {
  if (amount >= 1e7) return `₹${Number((amount / 1e7).toFixed(2))} crore`;
  if (amount >= 1e5) return `₹${Number((amount / 1e5).toFixed(2))} lakh`;
  return rupees(amount);
}
