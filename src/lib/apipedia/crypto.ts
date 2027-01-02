import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function encryptionKey(): Buffer {
  const configured = process.env.APIPEDIA_ENCRYPTION_KEY;
  if (!configured) throw new Error("APIPEDIA_ENCRYPTION_KEY is not configured.");
  const key = /^[a-f0-9]{64}$/i.test(configured)
    ? Buffer.from(configured, "hex")
    : Buffer.from(configured, "base64");
  if (key.length !== 32) throw new Error("APIPEDIA_ENCRYPTION_KEY must encode exactly 32 bytes (base64 or 64-character hex).");
  return key;
}

export function encryptApipediaToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return { token_ciphertext: ciphertext.toString("base64"), token_iv: iv.toString("base64"), token_tag: cipher.getAuthTag().toString("base64") };
}

export function decryptApipediaToken(record: { token_ciphertext: string; token_iv: string; token_tag: string }) {
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(record.token_iv, "base64"));
  decipher.setAuthTag(Buffer.from(record.token_tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(record.token_ciphertext, "base64")), decipher.final()]).toString("utf8");
}
