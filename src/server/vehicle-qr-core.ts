import { createCipheriv, createDecipheriv, createHmac } from "node:crypto";

const version = 1;
const aad = Buffer.from("brun-vehicle-qr-v1", "utf8");

function keys() {
  const encoded = process.env.VEHICLE_QR_SECRET;
  if (!encoded || !/^[A-Za-z0-9_-]{43}$/.test(encoded)) throw new Error("VEHICLE_QR_SECRET debe ser una clave base64url de 32 bytes.");
  const secret = Buffer.from(encoded, "base64url");
  if (secret.length !== 32 || secret.toString("base64url") !== encoded) throw new Error("VEHICLE_QR_SECRET no es válida.");
  return {
    encryption: createHmac("sha256", secret).update("brun-vehicle-qr-encryption-v1").digest(),
    nonce: createHmac("sha256", secret).update("brun-vehicle-qr-nonce-v1").digest(),
  };
}

export function encryptVehiclePlate(plate: string): string {
  if (!/^[A-Z0-9-]{4,12}$/.test(plate)) throw new Error("Placa inválida.");
  const key = keys();
  // El nonce depende de la placa y de una clave distinta para obtener un QR estable.
  const nonce = createHmac("sha256", key.nonce).update(plate, "utf8").digest().subarray(0, 12);
  const cipher = createCipheriv("aes-256-gcm", key.encryption, nonce);
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(plate, "utf8"), cipher.final()]);
  return Buffer.concat([Buffer.from([version]), nonce, ciphertext, cipher.getAuthTag()]).toString("base64url");
}

export function decryptVehiclePlate(code: string): string | null {
  const key = keys();
  if (!/^[A-Za-z0-9_-]{44,55}$/.test(code)) return null;
  const payload = Buffer.from(code, "base64url");
  if (payload.length < 33 || payload.length > 41 || payload[0] !== version || payload.toString("base64url") !== code) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key.encryption, payload.subarray(1, 13));
    decipher.setAAD(aad);
    decipher.setAuthTag(payload.subarray(-16));
    const plate = Buffer.concat([decipher.update(payload.subarray(13, -16)), decipher.final()]).toString("utf8");
    return /^[A-Z0-9-]{4,12}$/.test(plate) ? plate : null;
  } catch { return null; }
}
