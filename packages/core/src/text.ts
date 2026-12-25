/** `plural(3, "property", "properties")` → `3 properties`; `plural(1, "unit")` → `1 unit`. */
export function plural(
  count: number,
  singularWord: string,
  pluralWord = `${singularWord}s`,
): string {
  return `${count} ${count === 1 ? singularWord : pluralWord}`;
}

/** "Tunde Bakare" → "Tunde": the name used in greetings and buttons. */
export function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? "";
}

/** Electricity meter number as typed, grouped in fours: `045122879910` → `0451 2287 9910`. */
export function formatMeterNumberInput(enteredText: string): string {
  const digitsOnly = enteredText.replace(/\D/g, "").slice(0, 13);
  return digitsOnly.replace(/(\d{4})(?=\d)/g, "$1 ");
}

const BYTES_PER_KILOBYTE = 1024;

/** File size as the design writes it: `2.4 MB`, `640 KB`. */
export function formatFileSize(sizeBytes: number): string {
  const megabytes = sizeBytes / (BYTES_PER_KILOBYTE * BYTES_PER_KILOBYTE);
  if (megabytes >= 1) {
    return `${megabytes.toFixed(1).replace(/\.0$/, "")} MB`;
  }
  return `${Math.max(1, Math.round(sizeBytes / BYTES_PER_KILOBYTE))} KB`;
}
