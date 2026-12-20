import "server-only";
import { createHash } from "node:crypto";
import { Pool } from "@neondatabase/serverless";
import { APPOINTMENT_DURATION_MINUTES, APPOINTMENT_TIME_ZONE, appointmentWindow } from "@/lib/appointment-slots";
import { appointmentServices, type Appointment } from "@/schemas/appointment.schema";
import { getCalendarBusy, googleCalendarId, googleRequest, googleScopes } from "@/server/google-calendar-availability";

const sheetHeaders = ["Fecha", "Hora", "Nombre", "Teléfono", "Placa", "Servicio", "Estado", "ID de cita"];
const duration = APPOINTMENT_DURATION_MINUTES * 60_000;

export class AppointmentUnavailable extends Error {}

function sheetsValuesUrl() {
  const id = process.env.GOOGLE_APPOINTMENTS_SHEET_ID?.trim();
  if (!id) throw new Error("GOOGLE_APPOINTMENTS_SHEET_ID sin configurar");
  return `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values`;
}

async function readSheet(range: string) {
  const response = await googleRequest(googleScopes.sheets, `${sheetsValuesUrl()}/${encodeURIComponent(range)}`);
  if (!response.ok) throw new Error(`Google Sheets HTTP ${response.status}`);
  const data: { values?: string[][] } = await response.json();
  return data.values ?? [];
}

async function ensureSheetHeaders() {
  const [firstRow = []] = await readSheet("Citas!A1:H1");
  if (firstRow.length === 0) {
    const response = await googleRequest(googleScopes.sheets, `${sheetsValuesUrl()}/Citas%21A1%3AH1?valueInputOption=RAW`, {
      method: "PUT",
      body: JSON.stringify({ values: [sheetHeaders] }),
    });
    if (!response.ok) throw new Error(`Google Sheets encabezados HTTP ${response.status}`);
    return;
  }
  if (sheetHeaders.some((label, index) => firstRow[index]?.trim().toLowerCase() !== label.toLowerCase())) {
    throw new Error("Los encabezados de la pestaña Citas no coinciden");
  }
}

async function appendAppointment(input: Appointment, eventId: string) {
  const response = await googleRequest(
    googleScopes.sheets,
    `${sheetsValuesUrl()}/Citas%21A1%3AH:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      body: JSON.stringify({
        values: [[input.date, input.time, input.customerName, input.phone, input.plate, appointmentServices[input.service], "Confirmada", eventId]],
      }),
    },
  );
  if (!response.ok) throw new Error(`Google Sheets registro HTTP ${response.status}`);
}

async function saveToGoogle(input: Appointment, calendarId: string, start: number, end: number) {
  const eventId = input.requestId.replaceAll("-", "").toLowerCase();
  const fingerprint = createHash("sha256").update(JSON.stringify([
    input.date, input.time, input.service, input.customerName, input.phone, input.plate,
  ])).digest("hex");
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
  const existing = await googleRequest(googleScopes.calendar, `${url}/${eventId}?fields=status,extendedProperties`);
  if (existing.ok) {
    const event = await existing.json();
    if (event.status === "cancelled" || event.extendedProperties?.private?.bookingFingerprint !== fingerprint) {
      throw new AppointmentUnavailable("Esta solicitud ya no está disponible. Selecciona otro horario.");
    }
    const records = await readSheet("Citas!H2:H");
    if (records.some(([id]) => id === eventId)) return;
  } else {
    if (existing.status !== 404) throw new Error(`Google Calendar evento HTTP ${existing.status}`);
    const busy = await getCalendarBusy({ start, end });
    if (start <= Date.now() || busy.some((event) => event.start < end && event.end > start)) {
      throw new AppointmentUnavailable("Ese turno ya no está libre. Selecciona otro horario.");
    }
    await ensureSheetHeaders();
    const created = await googleRequest(googleScopes.calendar, `${url}?sendUpdates=none`, {
      method: "POST",
      body: JSON.stringify({
        id: eventId,
        summary: `Cita Mectec · ${appointmentServices[input.service]}`,
        description: `Cliente: ${input.customerName}\nTeléfono: ${input.phone}\nPlaca: ${input.plate}`,
        start: { dateTime: new Date(start).toISOString(), timeZone: APPOINTMENT_TIME_ZONE },
        end: { dateTime: new Date(end).toISOString(), timeZone: APPOINTMENT_TIME_ZONE },
        transparency: "opaque",
        extendedProperties: { private: { bookingFingerprint: fingerprint } },
      }),
    });
    if (!created.ok) throw new Error(`Google Calendar creación HTTP ${created.status}`);
  }

  try {
    await appendAppointment(input, eventId);
  } catch (error) {
    // Keep the event and let the same request retry its Sheets entry.
    console.error("Cita guardada en Calendar, pendiente en Sheets", error instanceof Error ? error.message : "");
    return { pendingSheet: true } as const;
  }
}

export async function saveAppointment(input: Appointment) {
  const window = appointmentWindow(input.date);
  const start = Date.parse(`${input.date}T${input.time}:00-04:00`);
  const end = start + duration;
  if (!window || window.closed || !Number.isFinite(start) || start < window.start || end > window.end) {
    throw new AppointmentUnavailable("Selecciona un turno dentro del horario de atención.");
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL sin configurar");
  const calendarId = googleCalendarId();
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Transaction-scoped locks protect both the retry ID and the selected slot.
      for (const key of [input.requestId, `${calendarId}:${start}`]) {
        const { rows } = await client.query("SELECT pg_try_advisory_xact_lock(hashtextextended($1, 0)) AS locked", [`appointment:${key}`]);
        if (rows[0]?.locked !== true) throw new Error("Ya hay una reserva en curso para esta solicitud o turno");
      }
      const result = await saveToGoogle(input, calendarId, start, end);
      await client.query("COMMIT");
      return result ?? { pendingSheet: false } as const;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}
