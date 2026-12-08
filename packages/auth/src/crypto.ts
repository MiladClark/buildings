import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

function deriveKey(): Buffer {
  const secret =
    process.env.VAHEDBAN_ENCRYPTION_KEY ||
    process.env.BETTER_AUTH_SECRET ||
    "vahedban-local-dev-encryption-key-change-in-production";
  return createHash("sha256").update(secret).digest();
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

export function decryptSecret(encoded: string): string {
  const [ivB64, tagB64, encB64] = encoded.split(".");
  if (!ivB64 || !tagB64 || !encB64) {
    throw new Error("کلید رمزنگاری‌شده نامعتبر است.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    deriveKey(),
    Buffer.from(ivB64, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(encB64, "base64url")),
    decipher.final(),
  ]);
  return plain.toString("utf8");
}

export function maskSecret(value: string | null | undefined): string {
  if (!value) return "";
  if (value.length <= 8) return "••••••••";
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}
