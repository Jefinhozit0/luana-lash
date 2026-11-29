import { createHmac, timingSafeEqual } from "node:crypto";

export function signPixWorkerRequest(secret: string, timestamp: string, body: string) {
  return createHmac("sha256", secret).update(`reconcile-pix\n${timestamp}\n${body}`).digest("hex");
}

export function verifyPixWorkerRequest(secret: string | undefined, headers: Headers, body: string) {
  const timestamp = headers.get("x-pix-worker-timestamp") ?? "";
  const signature = headers.get("x-pix-worker-signature") ?? "";
  if (!secret || !/^\d{13}$/.test(timestamp) || Math.abs(Date.now() - Number(timestamp)) > 60_000 ||
      !/^[\da-f]{64}$/.test(signature)) return false;
  const expected = signPixWorkerRequest(secret, timestamp, body);
  return timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
}
