export const APPOINTMENT_TIME_ZONE = "America/La_Paz";
export const APPOINTMENT_DURATION_MINUTES = 30;
const minute = 60_000;
const day = 24 * 60 * minute;

export function appointmentDate(date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: APPOINTMENT_TIME_ZONE }).format(date);
}

export function appointmentWindow(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const midnightUtc = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(midnightUtc.valueOf()) || midnightUtc.toISOString().slice(0, 10) !== date) return null;
  const today = new Date(`${appointmentDate()}T00:00:00Z`).valueOf();
  if (midnightUtc.valueOf() < today || midnightUtc.valueOf() > today + 30 * day) return null;
  const weekday = midnightUtc.getUTCDay();
  if (weekday === 0) return { closed: true } as const;
  // Bolivia uses UTC-04:00 throughout the year.
  return {
    closed: false,
    start: Date.parse(`${date}T09:00:00-04:00`),
    end: Date.parse(`${date}T${weekday === 6 ? "14:00" : "18:30"}:00-04:00`),
  } as const;
}

export function availableAppointments(
  window: { start: number; end: number },
  busy: { start: number; end: number }[],
  now = Date.now(),
) {
  const slots: string[] = [];
  const duration = APPOINTMENT_DURATION_MINUTES * minute;
  const time = new Intl.DateTimeFormat("es-BO", {
    timeZone: APPOINTMENT_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  for (let start = window.start; start + duration <= window.end; start += duration) {
    if (start <= now || busy.some((event) => event.start < start + duration && event.end > start)) continue;
    slots.push(time.format(start));
  }
  return slots;
}
