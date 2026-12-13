export type IdentityCountry = "PK" | "OTHER";

export function formatPakistaniIdentityNumber(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 13);
  const first = digits.slice(0, 5);
  const second = digits.slice(5, 12);
  const third = digits.slice(12, 13);

  if (digits.length <= 5) return first;
  if (digits.length <= 12) return `${first}-${second}`;
  return `${first}-${second}-${third}`;
}

export function isValidPakistaniIdentityNumber(value: string): boolean {
  return /^\d{5}-\d{7}-\d$/.test(value);
}

export function assertValidIdentityNumber(
  country: IdentityCountry,
  value: string,
): void {
  if (country === "PK" && !isValidPakistaniIdentityNumber(value)) {
    throw new Error(
      "Enter all 13 CNIC / B-Form digits (e.g. 54400-1234567-1).",
    );
  }
}
