import { Pool } from "@neondatabase/serverless";
import type { ReceptionSubmission } from "@/schemas/reception-submission.schema";

const fuelValues = { "Reserva / vacío": "empty", "1/4": "quarter", "1/2": "half", "3/4": "three_quarters", Lleno: "full", "No verificable": "unknown" } as const;
const inventoryValues = { "": "not_checked", Presente: "present", Ausente: "absent", "No aplica": "not_applicable" } as const;

export class ReceptionConflict extends Error {}

export async function saveVehicleReception(input: ReceptionSubmission, profileId: string, photoUrls: string[]) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL no está configurada");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [input.id]);
    const previous = await client.query("SELECT w.received_by FROM vehicle_receptions r JOIN workshop_visits w ON w.id = r.visit_id WHERE r.id = $1", [input.id]);
    if (previous.rows.length) {
      if (previous.rows[0].received_by !== profileId) throw new ReceptionConflict("La recepción ya pertenece a otro usuario.");
      await client.query("COMMIT");
      return { id: input.id, alreadySaved: true };
    }

    const d = input.data;
    const existing = await client.query("SELECT id FROM vehicles WHERE upper(regexp_replace(trim(plate), '\\s+', '', 'g')) = $1 FOR UPDATE", [d.plate]);
    let vehicleId: string;
    let customerId: string;
    if (input.customerMode === "new") {
      if (existing.rows.length) throw new ReceptionConflict("La placa ya está registrada. Busca el vehículo existente.");
      const vehicle = await client.query("INSERT INTO vehicles (plate, brand, model, model_year, vin, color) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id", [d.plate, d.brand || null, d.model, d.year || null, d.vin || null, d.color || null]);
      vehicleId = vehicle.rows[0].id;
      const customer = await client.query("INSERT INTO customers (full_name, phone) VALUES ($1, $2) RETURNING id", [d.customer, d.contact || null]);
      customerId = customer.rows[0].id;
      await client.query("INSERT INTO vehicle_customers (vehicle_id, customer_id, valid_from) VALUES ($1, $2, ($3::timestamptz AT TIME ZONE 'America/La_Paz')::date)", [vehicleId, customerId, d.date]);
    } else {
      if (!existing.rows.length) throw new ReceptionConflict("El vehículo ya no está disponible. Vuelve a buscar la placa.");
      vehicleId = existing.rows[0].id;
      if (vehicleId !== input.vehicleId) throw new ReceptionConflict("La placa cambió. Vuelve a buscar el vehículo.");
      const owner = await client.query("SELECT customer_id FROM vehicle_customers WHERE vehicle_id = $1 AND valid_until IS NULL FOR UPDATE", [vehicleId]);
      if ((owner.rows[0]?.customer_id ?? null) !== input.customerId) throw new ReceptionConflict("El propietario cambió. Vuelve a buscar el vehículo antes de continuar.");
      if (owner.rows.length) {
        customerId = owner.rows[0].customer_id;
        await client.query("UPDATE customers SET full_name = $1, phone = $2 WHERE id = $3", [d.customer, d.contact || null, customerId]);
      } else {
        const customer = await client.query("INSERT INTO customers (full_name, phone) VALUES ($1, $2) RETURNING id", [d.customer, d.contact || null]);
        customerId = customer.rows[0].id;
        await client.query("INSERT INTO vehicle_customers (vehicle_id, customer_id, valid_from) VALUES ($1, $2, ($3::timestamptz AT TIME ZONE 'America/La_Paz')::date)", [vehicleId, customerId, d.date]);
      }
      await client.query("UPDATE vehicles SET brand=$1, model=$2, model_year=$3, vin=$4, color=$5 WHERE id=$6", [d.brand || null, d.model, d.year || null, d.vin || null, d.color || null, vehicleId]);
    }
    const visit = await client.query("INSERT INTO workshop_visits (vehicle_id, customer_id, received_by, received_at, entry_reason) VALUES ($1, $2, $3, $4, $5) RETURNING id", [vehicleId, customerId, profileId, d.date, d.reason]);
    await client.query("INSERT INTO vehicle_receptions (id, visit_id, mileage, fuel_level, exterior_condition, interior_condition, dashboard_condition, keys_count, other_items, observations) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)", [input.id, visit.rows[0].id, d.mileage, fuelValues[d.fuel], d.exterior || null, d.interior || null, d.dashboard || null, d.keys === "" ? null : d.keys, d.otherItems || null, d.observations || null]);
    for (const [item, status] of Object.entries(input.inventory)) {
      await client.query("INSERT INTO reception_inventory (reception_id, item_name, status) VALUES ($1,$2,$3)", [input.id, item, inventoryValues[status]]);
    }
    for (const [index, photo] of input.photos.entries()) {
      await client.query("INSERT INTO photographs (id, reception_id, author_id, storage_url, section, caption) VALUES ($1,$2,$3,$4,$5,$6)", [photo.id, input.id, profileId, photoUrls[index], photo.section, photo.caption || null]);
    }
    await client.query("COMMIT");
    return { id: input.id, alreadySaved: false };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    if ((error as { code?: string }).code === "23505") throw new ReceptionConflict("La placa ya está registrada. Busca el vehículo existente.");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}
