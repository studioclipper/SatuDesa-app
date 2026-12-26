import "server-only";

import { createCipheriv, createHmac, randomBytes } from "node:crypto";

const KEY_BYTES = 32;
const NIK_PATTERN = /^\\d{16}$/;

function getEncryptionKey(): Buffer {
  const encoded = process.env.NIK_ENCRYPTION_KEY?.trim();
  if (!encoded) {
    throw Object.assign(new Error("NIK_ENCRYPTION_KEY belum dikonfigurasi."), {
      code: "NIK_ENCRYPTION_KEY_MISSING",
    });
  }

  // Accept a 32-byte key encoded as 64 hexadecimal characters.
  if (/^[0-9a-fA-F]{64}$/.test(encoded)) {
    return Buffer.from(encoded, "hex");
  }

  // Also accept standard Base64 and URL-safe Base64 (with optional padding).
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    throw Object.assign(new Error("NIK_ENCRYPTION_KEY harus berupa 64 karakter hex atau Base64."), {
      code: "NIK_ENCRYPTION_KEY_INVALID_FORMAT",
    });
  }

  const key = Buffer.from(base64, "base64");
  if (key.length !== KEY_BYTES) {
    throw Object.assign(new Error("NIK_ENCRYPTION_KEY harus menghasilkan tepat 32 byte."), {
      code: "NIK_ENCRYPTION_KEY_INVALID_LENGTH",
    });
  }
  return key;
}

export function validateNik(value: string): string {
  const normalized = value.replace(/\\s/g, "");
  if (!NIK_PATTERN.test(normalized)) throw new Error("NIK harus terdiri dari 16 digit.");
  return normalized;
}

export function maskNik(value: string): string {
  return "*".repeat(12) + validateNik(value).slice(-4);
}

export function hashNik(value: string): string {
  return createHmac("sha256", getEncryptionKey())
    .update("satudesa:nik-lookup:v1:")
    .update(validateNik(value))
    .digest("hex");
}

/** AES-256-GCM envelope: v1.<iv>.<auth-tag>.<ciphertext>, base64url segments. */
export function encryptNik(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(validateNik(value), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}
