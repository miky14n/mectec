"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import QRCode from "qrcode";
import { normalizeVehiclePlate, vehiclePublicUrl } from "@/lib/vehicle-plate";

const productionOrigin = "https://mectec-servicio-mecanico.netlify.app";

export default function QrGenerator() {
  const [plate, setPlate] = useState("");
  const [result, setResult] = useState<{ plate: string; url: string; image: string } | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const requestVersion = useRef(0);

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeVehiclePlate(plate);
    if (!normalized) { setMessage("Ingresa una placa válida de 4 a 12 caracteres."); return; }
    const version = ++requestVersion.current;
    setLoading(true); setResult(null); setMessage("");
    try {
      const response = await fetch("/api/sistema/qr", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plate: normalized }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo buscar el vehículo.");
      const origin = window.location.origin === "null" ? productionOrigin : window.location.origin;
      const url = vehiclePublicUrl(data.code, origin);
      const image = await QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 4, width: 720 });
      if (version === requestVersion.current) setResult({ plate: normalized, url, image });
    } catch (error) { if (version === requestVersion.current) setMessage(error instanceof Error ? error.message : "No se pudo generar el QR."); }
    finally { if (version === requestVersion.current) setLoading(false); }
  }

  async function copyUrl() {
    if (!result) return;
    try { await navigator.clipboard.writeText(result.url); setMessage("Enlace copiado."); }
    catch { setMessage("No se pudo copiar. Selecciona y copia el enlace mostrado."); }
  }

  return <main className="min-h-[100svh] bg-[#f4f7fb] p-4 text-slate-950 sm:p-8">
    <style>{`@media print { body * { visibility: hidden !important; } #qr-print, #qr-print * { visibility: visible !important; } #qr-print { position: absolute; inset: 0; width: 100%; border: 0; box-shadow: none; } }`}</style>
    <div className="mx-auto max-w-2xl">
      <Link href="/sistema" className="text-sm font-semibold text-blue-700">← Volver al panel</Link>
      <h1 className="mt-5 text-2xl font-bold">Crear QR de vehículo</h1>
      <p className="mt-2 text-sm text-slate-600">Busca la placa para generar un enlace público al vehículo y su último informe técnico.</p>
      <form onSubmit={generate} className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label htmlFor="plate" className="block text-sm font-semibold">Placa del vehículo</label>
        <div className="mt-2 flex flex-wrap gap-3"><input id="plate" value={plate} maxLength={20} onChange={(event) => { requestVersion.current++; setPlate(event.target.value.toUpperCase()); setResult(null); setMessage(""); setLoading(false); }} className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 uppercase" placeholder="1234ABC" /><button disabled={loading} className="min-h-11 rounded-xl bg-blue-700 px-5 font-semibold text-white disabled:opacity-50">{loading ? "Buscando…" : "Generar QR"}</button></div>
      </form>
      {message && <p role="status" className="mt-4 rounded-xl bg-blue-50 p-4 text-sm text-blue-950">{message}</p>}
      {result && <><div id="qr-print" className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm"><h2 className="text-xl font-bold">Vehículo {result.plate}</h2><Image src={result.image} alt={`Código QR para la placa ${result.plate}`} width={300} height={300} unoptimized className="mx-auto mt-4 h-auto w-full max-w-[300px]" /><p className="mt-3 break-all text-sm text-slate-700">{result.url}</p></div>
        <div className="mt-4 flex flex-wrap gap-3"><button type="button" onClick={copyUrl} className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 font-semibold">Copiar enlace</button><a href={result.image} download={`qr-${result.plate}.png`} className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 font-semibold">Descargar QR</a><button type="button" onClick={() => window.print()} className="min-h-11 rounded-xl bg-blue-700 px-4 font-semibold text-white">Imprimir</button></div>
        <p className="mt-4 text-sm text-slate-600">El enlace usa la dirección actual: {new URL(result.url).origin}. Si es un túnel temporal, dejará de funcionar cuando este se cierre.</p></>}
    </div>
  </main>;
}
