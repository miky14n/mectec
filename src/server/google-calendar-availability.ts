import "server-only";
import { sign } from "node:crypto";
import { z } from "zod";
import { APPOINTMENT_TIME_ZONE } from "@/lib/appointment-slots";
import credentialEnv from "./google-citas.json";

const tokenUrl = "https://oauth2.googleapis.com/token";
export const googleScopes = {
  availability: "https://www.googleapis.com/auth/calendar.freebusy",
  calendar: "https://www.googleapis.com/auth/calendar.events",
  sheets: "https://www.googleapis.com/auth/spreadsheets",
} as const;
const credentialsSchema = z.object({ client_email: z.string().email(), private_key: z.string().min(1) });
const tokenSchema = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() });
const calendarSchema = z.object({
  calendars: z.record(z.string(), z.object({
    errors: z.array(z.unknown()).optional(),
    busy: z.array(z.object({ start: z.iso.datetime({ offset: true }), end: z.iso.datetime({ offset: true }) })).optional(),
  })),
});
const cachedTokens = new Map<string, { value: string; expiresAt: number }>();

async function accessToken(scope: string) {
  const cachedToken = cachedTokens.get(scope);
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) return cachedToken.value;
  const credential = credentialsSchema.safeParse({
    client_email: process.env[credentialEnv.client_email]?.trim(),
    private_key: process.env[credentialEnv.private_key]?.replaceAll("\\n", "\n").trim(),
  });
  if (!credential.success) throw new Error("Las credenciales de Google para las citas no están configuradas.");
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const claims = encode({
    iss: credential.data.client_email,
    scope,
    aud: tokenUrl,
    iat: now,
    exp: now + 600,
  });
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${claims}`;
  const signature = sign("RSA-SHA256", Buffer.from(unsigned), credential.data.private_key).toString("base64url");
  const response = await fetch(tokenUrl, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Google OAuth HTTP ${response.status}`);
  const token = tokenSchema.parse(await response.json());
  cachedTokens.set(scope, { value: token.access_token, expiresAt: Date.now() + token.expires_in * 1000 });
  return token.access_token;
}

export function googleCalendarId() {
  const calendarId = process.env.GOOGLE_CALENDAR_ID?.trim();
  if (!calendarId) throw new Error("GOOGLE_CALENDAR_ID sin configurar");
  return calendarId;
}

export async function googleRequest(scope: string, url: URL | string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${await accessToken(scope)}`);
  if (init.body) headers.set("Content-Type", "application/json");
  return fetch(url, { ...init, headers, cache: "no-store", signal: AbortSignal.timeout(8000) });
}

export async function getCalendarBusy(window: { start: number; end: number }) {
  const calendarId = googleCalendarId();
  const response = await googleRequest(googleScopes.availability, "https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    body: JSON.stringify({
      timeMin: new Date(window.start).toISOString(),
      timeMax: new Date(window.end).toISOString(),
      timeZone: APPOINTMENT_TIME_ZONE,
      items: [{ id: calendarId }],
    }),
  });
  if (!response.ok) throw new Error(`Google Calendar HTTP ${response.status}`);
  const calendar = calendarSchema.parse(await response.json()).calendars[calendarId];
  if (!calendar?.busy || calendar.errors?.length) throw new Error("Google Calendar no devolvió la disponibilidad");
  return calendar.busy.map(({ start, end }) => ({ start: Date.parse(start), end: Date.parse(end) }));
}
