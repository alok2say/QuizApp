// Pure helpers for access codes. Safe in the browser too (Web Crypto only).

// 32 characters, no look-alikes (O/0, I/1), so byte % 32 is uniform
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 10
const MAX_CODE_LENGTH = 64

// Codes compare case- and space-insensitively everywhere
export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase()
}

// No @ (login treats anything with @ as an email) and no inner whitespace
export function isValidCode(code: string): boolean {
  const normalized = normalizeCode(code)
  return normalized.length > 0 && normalized.length <= MAX_CODE_LENGTH && !/[@\s]/.test(normalized)
}

export function looksLikeEmail(identifier: string): boolean {
  return identifier.includes('@')
}

export function generateCode(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join('')
}
