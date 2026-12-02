import "server-only";

export function receptionBlobAccess(): "public" | "private" {
  return process.env.NODE_ENV === "development" && process.env.RECEPTION_BLOB_ACCESS === "public" ? "public" : "private";
}

export function receptionPhotoPrefix(profileId: string, receptionId: string) {
  const branch = process.env.NEON_BRANCH;
  if (!branch || !/^[a-zA-Z0-9_-]{1,80}$/.test(branch)) throw new Error("Rama de Neon no configurada para fotografías");
  return `recepciones/${branch}/${profileId}/${receptionId}/`;
}

export function reportPhotoPrefix(profileId: string, reportId: string) {
  const branch = process.env.NEON_BRANCH;
  if (!branch || !/^[a-zA-Z0-9_-]{1,80}$/.test(branch)) throw new Error("Rama de Neon no configurada para fotografías");
  return `informe-tecnicos/${branch}/${profileId}/${reportId}/`;
}

export function reportScannerPrefix(profileId: string, reportId: string) {
  return `${reportPhotoPrefix(profileId, reportId)}escaner/`;
}
