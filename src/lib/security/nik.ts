import "server-only";

import { createCipheriv, createHmac, randomBytes } from "node:crypto";

const KEY_BYTES = 32;
const NIK_PATTERN = /^\\d{16}$/;

function invalidKey(message: string, code: string): Error {
  return Object.assign(new Error(message), { code });
}

function getEncryptionKey(): Buffer {
  const encoded = process.env.NIK_ENCRYPTION_KEY?.trim();
  if (!encoded) {
    throw invalidKey("NIK_ENCRYPTION_KEY belum dikonfigurasi.", "NIK_ENCRYPTION_KEY_MISSING");
  }

  if (/^[0-9a-fA-F]{64}$/.test(encoded)) {
    return Buffer.from(encoded, "hex");
  }

  // Accept canonical standard Base64 or URL-safe Base64, with optional valid padding.
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    throw invalidKey(
      "NIK_ENCRYPTION_KEY harus berupa 64 karakter hex atau Base64 yang valid.",
      "NIK_ENCRYPTION_KEY_INVALID_FORMAT",
    );
  }

  const unpadded = base64.replace(/=+$/, "");
  const paddingLength = base64.length - unpadded.length;
  if (
    unpadded.length % 4 === 1 ||
    (paddingLength > 0 &&
      (base64.length % 4 !== 0 ||
        paddingLength !== (4 - (unpadded.length % 4)) % 4))
  ) {
    throw invalidKey(
      "NIK_ENCRYPTION_KEY harus berupa Base64 yang valid.",
      "NIK_ENCRYPTION_KEY_INVALID_FORMAT",
    );
  }

  const key = Buffer.from(base64, "base64");
  const canonical = key.toString("base64").replace(/=+$/, "");
  if (canonical !== unpadded) {
    throw invalidKey(
      "NIK_ENCRYPTION_KEY harus berupa Base64 kanonis.",
      "NIK_ENCRYPTION_KEY_INVALID_FORMAT",
    );
  }
  if (key.length !== KEY_BYTES) {
    throw invalidKey(
      "NIK_ENCRYPTION_KEY harus menghasilkan tepat 32 byte.",
      "NIK_ENCRYPTION_KEY_INVALID_LENGTH",
    );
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
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}
