/** Valida solicitudes JSON del mismo origen, incluso detrás de un proxy HTTPS. */
export function isSameOriginJsonRequest(request: Request): boolean {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return false;
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const forwardedProtocol = request.headers.get("x-forwarded-proto");
  if (!origin || !host || /[\s/\\?#@]/.test(host)) return false;
  const protocol = forwardedProtocol || new URL(request.url).protocol.slice(0, -1);
  if (protocol !== "http" && protocol !== "https") return false;
  try {
    const expectedOrigin = new URL(`${protocol}://${host}`).origin;
    return origin === expectedOrigin;
  } catch {
    return false;
  }
}
