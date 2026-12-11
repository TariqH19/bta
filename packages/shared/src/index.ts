export const supportedCurrencies = ["EUR","USD","GBP"] as const;
export type FiatCurrency = typeof supportedCurrencies[number];

export const cryptoAssets = ["BTC","ETH","USDC","USDT"] as const;
export type CryptoAsset = typeof cryptoAssets[number];

export const formatBaseUnits = (
  amount: number | string | bigint,
  currency: string,
  decimals: number,
  locale = "en-IE",
  trimTrailingZeros = false
) => {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 30) {
    throw new RangeError("Decimals must be an integer between 0 and 30");
  }
  if (typeof amount === "number" && !Number.isSafeInteger(amount)) {
    throw new RangeError("Numeric amounts must be safe integers; use a decimal string for large values");
  }
  const raw = typeof amount === "bigint" ? amount.toString() : String(amount);
  if (!/^-?\d+$/.test(raw)) throw new TypeError("Amount must be an integer string");
  const value = BigInt(raw);
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const scale = 10n ** BigInt(decimals);
  const whole = absolute / scale;
  const rawFraction = decimals ? (absolute % scale).toString().padStart(decimals, "0") : "";
  const fraction = trimTrailingZeros ? rawFraction.replace(/0+$/, "") : rawFraction;
  const wholeText = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(whole);
  const decimal = new Intl.NumberFormat(locale).formatToParts(1.1).find(part => part.type === "decimal")?.value ?? ".";
  return `${currency} ${negative ? "-" : ""}${wholeText}${fraction ? decimal + fraction : ""}`;
};

export const formatMoney = (minor: number | string, currency: string, locale = "en-IE") => {
  const value = typeof minor === "bigint" ? minor : BigInt(minor);
  const digits = new Intl.NumberFormat(locale, { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const scale = 10n ** BigInt(digits);
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / scale;
  const fraction = (absolute % scale).toString().padStart(digits, "0");
  const wholeText = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(whole);
  const parts = new Intl.NumberFormat(locale, { style: "currency", currency }).formatToParts(negative ? -1 : 1);
  const decimal = parts.find(part => part.type === "decimal")?.value ?? ".";
  const currencyPrefix = parts.filter(part => ["currency", "literal"].includes(part.type) && parts.indexOf(part) < parts.findIndex(x => x.type === "integer")).map(part => part.value).join("");
  const currencySuffix = parts.filter(part => ["currency", "literal"].includes(part.type) && parts.indexOf(part) > parts.findIndex(x => x.type === "integer")).map(part => part.value).join("");
  return `${negative ? "-" : ""}${currencyPrefix}${wholeText}${digits ? decimal + fraction : ""}${currencySuffix}`;
};


/** Convert a user-entered major-unit decimal into exact minor units. */
export const parseMajorToMinor = (input: string, decimals = 2): string => {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 12) {
    throw new RangeError("Decimals must be an integer between 0 and 12");
  }
  const match = /^(0|[1-9]\d*)(?:\.(\d+))?$/.exec(input.trim());
  if (!match) throw new TypeError("Enter a valid positive decimal amount");
  const fraction = match[2] ?? "";
  if (fraction.length > decimals) throw new RangeError(`Amount supports at most ${decimals} decimal places`);
  const paddedFraction = (fraction + "0".repeat(decimals)).slice(0, decimals) || "0";
  const minor = BigInt(match[1]) * (10n ** BigInt(decimals)) + BigInt(paddedFraction);
  if (minor <= 0n) throw new RangeError("Amount must be greater than zero");
  return minor.toString();
};

/** Validate an integer minor-unit value while preserving exact decimal strings. */
export const parseMinorUnits = (value: unknown, maximum: string): string | null => {
  let raw: string;
  if (typeof value === "string") raw = value;
  else if (typeof value === "number" && Number.isSafeInteger(value)) raw = String(value);
  else return null;
  if (!/^(0|[1-9]\d{0,11})$/.test(raw) || !/^(0|[1-9]\d*)$/.test(maximum)) return null;
  const amount = BigInt(raw);
  return amount > 0n && amount <= BigInt(maximum) ? amount.toString() : null;
};

