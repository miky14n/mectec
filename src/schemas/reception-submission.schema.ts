import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max);
const integerText = z.string().regex(/^\d+$/).transform(Number).refine(Number.isSafeInteger);
export const receptionSubmissionSchema = z.object({
  id: z.string().uuid(),
  customerMode: z.enum(["search", "new"]),
  vehicleId: z.string().uuid().nullable(),
  customerId: z.string().uuid().nullable(),
  data: z.object({
    customer: z.string().trim().min(1).max(150),
    contact: optionalText(30),
    plate: z.string().trim().max(12).transform((value) => value.replace(/\s+/g, "").toUpperCase()).refine((value) => value.length >= 4),
    brand: optionalText(80), model: z.string().trim().min(1).max(100),
    year: z.union([z.literal(""), integerText.refine((value) => value >= 1900 && value <= new Date().getFullYear() + 1)]),
    vin: optionalText(50), color: optionalText(50),
    date: z.string().datetime({ offset: true }),
    reason: z.string().trim().min(1).max(5000),
    mileage: integerText.refine((value) => value <= 2147483647),
    fuel: z.enum(["Reserva / vacío", "1/4", "1/2", "3/4", "Lleno", "No verificable"]),
    exterior: optionalText(5000), interior: optionalText(5000), dashboard: optionalText(5000),
    keys: z.union([z.literal(""), integerText.refine((value) => value <= 2147483647)]),
    otherItems: optionalText(5000), observations: optionalText(5000),
  }),
  inventory: z.record(z.string().min(1).max(100), z.enum(["", "Presente", "Ausente", "No aplica"])),
  photos: z.array(z.object({ id: z.string().uuid(), section: z.enum(["vehicle", "exterior", "interior", "dashboard", "objects"]), caption: optionalText(500), pathname: z.string().min(1).max(500) })).max(30),
}).superRefine((value, context) => {
  if ((value.customerMode === "search" && !value.vehicleId) || (value.customerMode === "new" && (value.vehicleId || value.customerId))) context.addIssue({ code: "custom", path: ["vehicleId"], message: "Selecciona de nuevo el vehículo." });
  if (new Set(value.photos.map((photo) => photo.id)).size !== value.photos.length || new Set(value.photos.map((photo) => photo.pathname)).size !== value.photos.length) {
    context.addIssue({ code: "custom", path: ["photos"], message: "Las fotografías deben ser únicas." });
  }
});
export type ReceptionSubmission = z.output<typeof receptionSubmissionSchema>;
