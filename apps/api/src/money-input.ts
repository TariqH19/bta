/** Parse an integer minor-unit input without coercing unsafe JavaScript numbers. */
export const parseMinorUnitInput = (value: unknown, maximum: string): string | null => {
  let raw: string;
  if (typeof value === "string") raw = value;
  else if (typeof value === "number" && Number.isSafeInteger(value)) raw = String(value);
  else return null;
  if (!/^(0|[1-9]\d{0,11})$/.test(raw) || !/^(0|[1-9]\d*)$/.test(maximum)) return null;
  const amount = BigInt(raw);
  return amount > 0n && amount <= BigInt(maximum) ? amount.toString() : null;
};
