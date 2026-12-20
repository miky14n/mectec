import { z } from "zod";

export const appointmentServices = {
  maintenance: "Mantenimiento preventivo",
  diagnosis: "Diagnóstico computarizado",
  repair: "Reparación especializada",
  inspection: "Inspección antes de comprar",
  other: "Otro servicio",
} as const;

export const appointmentSchema = z.object({
  requestId: z.uuid(),
  date: z.iso.date(),
  time: z.string().regex(/^\d{2}:(00|30)$/),
  service: z.enum(Object.keys(appointmentServices) as (keyof typeof appointmentServices)[]),
  customerName: z.string().trim().min(2).max(100).regex(/^[\p{L}\p{M} .’'-]+$/u),
  phone: z.string().trim().max(22).regex(/^\+?[\d ()-]+$/)
    .refine((value) => /^(?:\D*\d){7,15}\D*$/.test(value)),
  plate: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9 -]{2,13}$/),
});

export type Appointment = z.infer<typeof appointmentSchema>;
