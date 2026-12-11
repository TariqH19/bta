/** Input guards shared by password and passkey authentication routes. */
export function isValidDeviceId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(value);
}

export function isValidAuthIdentifier(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 254;
}

export function isValidPasswordInput(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 1024;
}

export function isValidNewPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= 12 && value.length <= 1024;
}
