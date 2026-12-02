const MAX_DIMENSION = 1920;
const WEBP_QUALITY = 0.82;

export function scaledImageDimensions(width: number, height: number) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new Error("Las dimensiones de la imagen no son válidas.");
  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Convierte una imagen del navegador a WebP y descarta sus metadatos originales. */
export async function optimizeImage(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("No se pudo abrir la imagen."));
      image.src = url;
    });

    const { width, height } = scaledImageDimensions(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo procesar la imagen en este navegador.");
    context.drawImage(image, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", WEBP_QUALITY));
    canvas.width = 0;
    canvas.height = 0;
    if (!blob || blob.type !== "image/webp" || blob.size === 0) throw new Error("Este navegador no pudo convertir la imagen a WebP.");
    const name = `${file.name.replace(/\.[^.]+$/, "") || "imagen"}.webp`;
    return new File([blob], name, { type: "image/webp", lastModified: file.lastModified });
  } finally {
    URL.revokeObjectURL(url);
  }
}
