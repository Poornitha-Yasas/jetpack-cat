import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto"

const ENVELOPE_PREFIX = "v1"
const IV_BYTES = 12
const TAG_BYTES = 16

function getRawEncryptionSecret(): string {
  return (process.env.APP_ENCRYPTION_KEY ?? "").trim().replace(/^["']|["']$/g, "")
}

export function isEncryptionConfigured(): boolean {
  return getRawEncryptionSecret().length >= 32
}

function deriveKey(): Buffer {
  const raw = getRawEncryptionSecret()
  if (raw.length < 32) {
    throw new Error("APP_ENCRYPTION_KEY is missing or too short (minimum 32 chars).")
  }

  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex")
  }

  try {
    const decoded = Buffer.from(raw, "base64")
    if (decoded.length === 32 && decoded.toString("base64") === raw) {
      return decoded
    }
  } catch {
    // Fall through to SHA-256 derivation
  }

  return createHash("sha256").update(raw).digest()
}

export function encryptApiKey(plaintext: string): string {
  const key = deriveKey()
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${ENVELOPE_PREFIX}:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`
}

export function decryptApiKey(payload: string): string {
  const parts = payload.split(":")
  if (parts.length !== 4 || parts[0] !== ENVELOPE_PREFIX) {
    throw new Error("Unsupported encrypted key format.")
  }

  const [, ivB64, tagB64, dataB64] = parts
  const key = deriveKey()
  const iv = Buffer.from(ivB64, "base64")
  const tag = Buffer.from(tagB64, "base64")
  const data = Buffer.from(dataB64, "base64")

  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new Error("Corrupted encrypted key metadata.")
  }

  const decipher = createDecipheriv("aes-256-gcm", key, iv)
  decipher.setAuthTag(tag)
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()])
  return decrypted.toString("utf8")
}

export function maskApiKey(raw: string): string {
  const clean = raw.trim()
  if (clean.length <= 8) {
    return `••••${clean.slice(-4)}`
  }
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`
}

export function hashKeyScope(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex").slice(0, 12)
}
