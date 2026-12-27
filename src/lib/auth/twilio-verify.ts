import "server-only";

const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID?.trim();

function getConfig() {
  if (!accountSid || !authToken || !serviceSid ||
      !/^AC[0-9a-fA-F]{32}$/.test(accountSid) ||
      !/^VA[0-9a-fA-F]{32}$/.test(serviceSid)) {
    throw new Error("TWILIO_CONFIGURATION_MISSING");
  }
  return { accountSid, authToken, serviceSid };
}

export function normalizeIndonesianPhone(value: string) {
  const digits = value.replace(/[^\d+]/g, "");
  let normalized = digits;
  if (normalized.startsWith("0")) normalized = `+62${normalized.slice(1)}`;
  else if (normalized.startsWith("62")) normalized = `+${normalized}`;
  else if (!normalized.startsWith("+")) normalized = `+62${normalized}`;
  if (!/^\+62[0-9]{8,13}$/.test(normalized)) {
    throw new Error("INVALID_PHONE");
  }
  return normalized;
}

async function requestTwilio(path: string, body: URLSearchParams) {
  const config = getConfig();
  const response = await fetch(
    `https://verify.twilio.com/v2/Services/${config.serviceSid}/${path}`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
      cache: "no-store",
    },
  );
  const payload = await response.json().catch(() => null) as
    | { status?: string; valid?: boolean; message?: string; code?: number }
    | null;
  if (!response.ok) {
    const error = new Error("TWILIO_REQUEST_FAILED") as Error & { status?: number; code?: number };
    error.status = response.status;
    error.code = payload?.code;
    throw error;
  }
  return payload;
}

export async function startSmsVerification(phone: string) {
  return requestTwilio("Verifications", new URLSearchParams({ To: phone, Channel: "sms" }));
}

export async function checkSmsVerification(phone: string, code: string) {
  const result = await requestTwilio(
    "VerificationCheck",
    new URLSearchParams({ To: phone, Code: code }),
  );
  return result?.status === "approved" || result?.valid === true;
}
