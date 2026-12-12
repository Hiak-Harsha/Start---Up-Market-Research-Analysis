export function validateString(val, name, min = 1, max = 1000) {
  if (typeof val !== "string") return `${name} must be a string.`;
  const trimmed = val.trim();
  if (trimmed.length < min) return `${name} must be at least ${min} characters.`;
  if (trimmed.length > max) return `${name} must be at most ${max} characters.`;
  return null;
}
