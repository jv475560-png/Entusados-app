export function orderNumberFromCode(code: string): string {
  if (/^\d+$/.test(code)) return code
  const parts = code.split('-')
  const suffix = parts[parts.length - 1] ?? ''
  const numeric = Number.parseInt(suffix, 10)
  if (Number.isFinite(numeric)) return String(numeric)
  const digits = code.replace(/\D/g, '')
  return digits ? String(Number.parseInt(digits.slice(-4), 10)) : code
}
