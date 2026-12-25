import "server-only";

import { createCipheriv, randomBytes } from "node:crypto";

const KEY_BYTES = 32;
const NIK_PATTERN = /^\d{16}$/;

function getEncryptionKey(): Buffer {
  const encoded = process.env.NIK_ENCRYPTION_KEY;
  if (!encoded) throw new Error("NIK_ENCRYPTION_KEY belum dikonfigurasi.");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== KEY_BYTES) throw new Error("NIK_ENCRYPTION_KEY harus berupa 32 byte dalam format base64.");
  return key;
}

export function validateNik(value: string): string {
  const normalized = value.replace(/\s/g, "");
  if (!NIK_PATTERN.test(normalized)) throw new Error("NIK harus terdiri dari 16 digit.");
  return normalized;
}

export function maskNik(value: string): string {
  const nik = validateNik(value);
  return "*".repeat(12) + nik.slice(-4);
}

/** AES-256-GCM envelope: v1.<iv>.<auth-tag>.<ciphertext>, base64url segments. */
export function encryptNik(value: string): string {
  const nik = validateNik(value);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(nik, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(".");
}
