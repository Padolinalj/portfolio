export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/** True if a contact value is still a placeholder like "EMAIL_HERE" or "GITHUB_URL". */
export function isPlaceholder(value: string) {
  return /^[A-Z_]+$/.test(value);
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
