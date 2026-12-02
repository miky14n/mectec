"use client";

import { AlertTriangle, ArrowLeft, Check, ChevronLeft, ChevronRight, ClipboardCheck, ListChecks, Save, UserRound, CarFront } from "lucide-react";
import Link from "next/link";
import { put } from "@vercel/blob/client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PwaInstallButton } from "@/components/shared/pwa-install-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SessionPhotoField, useSessionPhotos } from "@/components/shared/session-photos";
import { receptionSubmissionSchema } from "@/schemas/reception-submission.schema";

const steps = [
  { label: "Ingreso", icon: ClipboardCheck },
  { label: "Estado", icon: CarFront },
  { label: "Inventario", icon: ListChecks },
  { label: "Revisión", icon: Check },
];
const inputClass = "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10";
const textareaClass = cn(inputClass, "min-h-28 resize-y py-3");
const items = ["Llave de repuesto", "Rueda de auxilio", "Gato", "Llave de ruedas", "Triángulo de seguridad", "Extintor", "Botiquín", "Radio / pantalla", "Documentos", "Alfombras"];
const initial = { customer: "", contact: "", plate: "", brand: "", model: "", year: "", vin: "", color: "", date: "", receiver: "", reason: "", mileage: "", fuel: "", exterior: "", interior: "", dashboard: "", keys: "", otherItems: "", observations: "" };
type Reception = typeof initial;

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}{required && <span className="ml-1 text-red-600">*</span>}</span>{children}</label>;
}

export default function VehicleReceptionForm({ receiverName, publicPhotoTesting }: { receiverName: string; publicPhotoTesting: boolean }) {
  const [step, setStep] = useState(0);
  const [data, setData] = useState<Reception>({ ...initial, receiver: receiverName });
  const [customerMode, setCustomerMode] = useState<"search" | "new">("search");
  const [lookupStatus, setLookupStatus] = useState<"idle" | "loading" | "found" | "error">("idle");
  const [lookupMessage, setLookupMessage] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState<{ vehicleId: string; customerId: string | null } | null>(null);
  const [receptionId, setReceptionId] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  const lookupVersion = useRef(0);
  const [inventory, setInventory] = useState<Record<string, string>>({});
  const photoState = useSessionPhotos();
  const { photos } = photoState;
  const photoField = (label: string, section: string) => <SessionPhotoField label={label} section={section} {...photoState} />;
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    try {
      const draft = localStorage.getItem("brun-vehicle-reception-draft");
      if (draft) {
        const parsed = JSON.parse(draft);
        // El borrador se recupera del navegador después de la hidratación.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setData({ ...initial, ...parsed.data, receiver: receiverName });
        setCustomerMode(parsed.customerMode === "search" ? "search" : "new");
        if (typeof parsed.receptionId === "string" && /^[0-9a-f-]{36}$/i.test(parsed.receptionId)) setReceptionId(parsed.receptionId);
        setInventory(parsed.inventory ?? {});
        setSavedAt(parsed.savedAt ?? null);
      } else {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        setData((current) => ({ ...current, date: now.toISOString().slice(0, 16), receiver: receiverName }));
      }
    } catch {
      setSaveError("No se pudo cargar el borrador guardado en este navegador.");
    }
  }, [receiverName]);

  function update(field: keyof Reception, value: string) { setData((current) => ({ ...current, [field]: value })); }
  function saveDraft() {
    try {
      const timestamp = new Date().toISOString();
      localStorage.setItem("brun-vehicle-reception-draft", JSON.stringify({ data: { ...data, receiver: receiverName }, customerMode, receptionId, inventory, savedAt: timestamp }));
      setSavedAt(timestamp);
      setSaveError("");
    } catch { setSaveError("No se pudo guardar el borrador en este navegador."); }
  }
  function changeMode(mode: "search" | "new") {
    if (mode === customerMode) return;
    if ([data.customer, data.contact, data.plate, data.brand, data.model, data.year, data.vin, data.color].some(Boolean) && !window.confirm("Al cambiar de opción se limpiarán los datos del cliente y vehículo. ¿Deseas continuar?")) return;
    lookupVersion.current += 1;
    setCustomerMode(mode);
    setLookupStatus("idle");
    setSelectedVehicle(null);
    setLookupMessage("");
    setData((current) => ({ ...current, customer: "", contact: "", brand: "", model: "", year: "", vin: "", color: "" }));
  }
  async function searchPlate() {
    const plate = data.plate.trim();
    if (plate.length < 4 || plate.length > 12) { setLookupStatus("error"); setLookupMessage("Ingresa una placa de 4 a 12 caracteres."); return; }
    const version = ++lookupVersion.current;
    setLookupStatus("loading");
    setLookupMessage("");
    try {
      const response = await fetch("/api/sistema/vehiculos/buscar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plate }) });
      const result = await response.json();
      if (version !== lookupVersion.current) return;
      if (!response.ok) { setLookupStatus("error"); setLookupMessage(result.error || "No se pudo realizar la búsqueda."); return; }
      setData((current) => ({ ...current, ...result.vehicle, receiver: receiverName }));
      setSelectedVehicle({ vehicleId: result.vehicleId, customerId: result.customerId });
      setLookupStatus("found");
      setLookupMessage(result.vehicle.customer ? "Vehículo encontrado. Confirma los datos del cliente." : "Vehículo encontrado sin propietario actual. Completa los datos del cliente.");
    } catch {
      if (version === lookupVersion.current) { setLookupStatus("error"); setLookupMessage("No se pudo conectar. Revisa tu conexión e inténtalo nuevamente."); }
    }
  }
  async function submitReception() {
    if (photoState.pending > 0) { setSubmitMessage("Espera a que terminen de optimizarse las fotografías."); return; }
    if (missing.length) { setSubmitMessage(`Completa: ${missing.join(", ")}.`); return; }
    if (photos.length > 30) { setSubmitMessage("La recepción admite hasta 30 fotografías."); return; }
    const date = new Date(data.date);
    if (Number.isNaN(date.getTime())) { setSubmitMessage("La fecha y hora de ingreso no son válidas."); return; }
    const payload = { id: receptionId, customerMode, vehicleId: selectedVehicle?.vehicleId ?? null, customerId: selectedVehicle?.customerId ?? null, data: { ...data, date: date.toISOString() }, inventory };
    const validation = receptionSubmissionSchema.safeParse({ ...payload, photos: photos.map((photo) => ({ id: photo.id, section: photo.section, caption: photo.caption, pathname: photo.id })) });
    // Las ubicaciones definitivas se crean durante la subida; comprobar campos antes de subir.
    if (!validation.success) { setSubmitMessage("Revisa los datos: placa, año, kilometraje y cantidad de llaves deben ser válidos; la descripción de cada foto admite hasta 500 caracteres."); return; }
    setSubmitting(true);
    setSubmitMessage("");
    try {
      localStorage.setItem("brun-vehicle-reception-draft", JSON.stringify({ data: { ...data, receiver: receiverName }, customerMode, receptionId, inventory, savedAt: new Date().toISOString() }));
      const uploaded: { id: string; section: string; caption: string; pathname: string }[] = [];
      for (const photo of photos) {
        const tokenResponse = await fetch("/api/sistema/recepciones/fotografias", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ receptionId, photoId: photo.id, type: photo.file.type }) });
        const tokenData = await tokenResponse.json();
        if (!tokenResponse.ok) throw new Error(tokenData.error || "No se pudo preparar una fotografía.");
        if (!tokenData.exists) await put(tokenData.pathname, photo.file, { access: tokenData.access, token: tokenData.token, contentType: photo.file.type });
        uploaded.push({ id: photo.id, section: photo.section, caption: photo.caption, pathname: tokenData.pathname });
      }
      const response = await fetch("/api/sistema/recepciones", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, photos: uploaded }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo guardar la recepción.");
      try {
        const draft = JSON.parse(localStorage.getItem("brun-vehicle-reception-draft") || "null");
        if (draft?.receptionId === receptionId) localStorage.removeItem("brun-vehicle-reception-draft");
      } catch { /* No se elimina un borrador que no se puede identificar. */ }
      setSaved(true);
      setSubmitMessage("Recepción registrada correctamente.");
    } catch (error) {
      setSubmitMessage(error instanceof Error ? error.message : "No se pudo guardar la recepción. Conserva el borrador e inténtalo de nuevo.");
    } finally { setSubmitting(false); }
  }
  const hasVerifiedVehicle = customerMode === "new" || lookupStatus === "found";
  const required = [hasVerifiedVehicle ? data.customer : "", hasVerifiedVehicle ? data.plate : "", hasVerifiedVehicle ? data.model : "", data.date, data.receiver, data.reason, data.mileage, data.fuel];
  const completion = Math.round(required.filter((value) => value.trim()).length / required.length * 100);
  const missing = [["Cliente", data.customer], ["Placa", data.plate], ["Modelo", data.model], ["Fecha y hora", data.date], ["Responsable", data.receiver], ["Motivo de ingreso", data.reason], ["Kilometraje", data.mileage], ["Nivel de combustible", data.fuel]].filter(([, value]) => !value.trim()).map(([label]) => label);
  if (customerMode === "search" && lookupStatus !== "found") missing.unshift("Buscar y confirmar vehículo");
  const field = (label: string, name: keyof Reception, options?: { required?: boolean; type?: string; placeholder?: string }) => <Field label={label} required={options?.required}><input className={inputClass} type={options?.type ?? "text"} min={options?.type === "number" ? 0 : undefined} value={data[name]} onChange={(e) => update(name, name === "plate" ? e.target.value.toUpperCase() : e.target.value)} placeholder={options?.placeholder} /></Field>;
  const note = (label: string, name: keyof Reception, placeholder: string) => <Field label={label}><textarea className={textareaClass} value={data[name]} onChange={(e) => update(name, e.target.value)} placeholder={placeholder} /></Field>;
  const content = [
    <div key="entry" className="grid gap-5 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5"><h3 className="mb-4 flex items-center gap-2 font-bold"><ClipboardCheck className="size-5 text-blue-700" /> Recepción</h3><div className="grid gap-4 sm:grid-cols-2">{field("Fecha y hora de ingreso", "date", { type: "datetime-local", required: true })}<Field label="Responsable de recepción" required><input className={cn(inputClass, "bg-slate-100")} value={receiverName} readOnly /></Field><div className="sm:col-span-2">{note("Motivo de ingreso *", "reason", "Describe lo que solicita o informa el cliente...")}</div></div></div>
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5"><h3 className="mb-4 flex items-center gap-2 font-bold"><UserRound className="size-5 text-blue-700" /> Cliente y vehículo</h3><fieldset className="mb-5"><legend className="mb-2 text-sm font-semibold text-slate-700">¿Cómo deseas registrar al cliente?</legend><div className="grid gap-2 sm:grid-cols-2">{([{ value: "search", label: "Buscar cliente" }, { value: "new", label: "Registrar nuevo" }] as const).map((option) => <label key={option.value} className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 text-sm font-semibold", customerMode === option.value ? "border-blue-500 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-700")}><input type="radio" name="customer-mode" value={option.value} checked={customerMode === option.value} onChange={() => changeMode(option.value)} className="size-4 accent-blue-700" />{option.label}</label>)}</div></fieldset><div className="grid gap-4 sm:grid-cols-2">{customerMode === "search" ? <div className="sm:col-span-2"><Field label="Placa" required><div className="flex gap-2"><input className={inputClass} value={data.plate} maxLength={12} autoCapitalize="characters" onChange={(event) => { lookupVersion.current += 1; setSelectedVehicle(null); setLookupStatus("idle"); setLookupMessage(""); update("plate", event.target.value.toUpperCase()); }} placeholder="Ingresa la placa" /><Button type="button" className="h-11 shrink-0" disabled={lookupStatus === "loading"} onClick={searchPlate}>{lookupStatus === "loading" ? "Buscando…" : "Buscar"}</Button></div></Field>{lookupMessage && <p role={lookupStatus === "error" ? "alert" : "status"} className={cn("mt-2 text-sm", lookupStatus === "error" ? "text-red-700" : "text-blue-700")}>{lookupMessage}</p>}</div> : <div className="sm:col-span-2">{field("Placa", "plate", { required: true })}</div>}{(customerMode === "new" || lookupStatus === "found") && <>{field("Cliente", "customer", { required: true, placeholder: "Nombre completo" })}{field("Contacto", "contact", { type: "tel", placeholder: "+591" })}{field("Marca", "brand")}{field("Modelo", "model", { required: true })}{field("Año", "year", { type: "number" })}{field("VIN / chasis", "vin")}{field("Color", "color")}<div className="sm:col-span-2">{photoField("Foto del vehículo", "vehicle")}</div></>}</div></div>
    </div>,
    <div key="condition" className="space-y-5"><div className="grid gap-4 sm:grid-cols-2">{field("Kilometraje (km)", "mileage", { required: true, type: "number", placeholder: "Kilometraje al ingreso" })}<Field label="Nivel de combustible" required><select className={inputClass} value={data.fuel} onChange={(e) => update("fuel", e.target.value)}><option value="">Seleccionar</option><option>Reserva / vacío</option><option>1/4</option><option>1/2</option><option>3/4</option><option>Lleno</option><option>No verificable</option></select></Field></div>{note("Estado exterior", "exterior", "Golpes, rayaduras, vidrios, luces y neumáticos...")}{photoField("Fotos del exterior", "exterior")}{note("Estado interior", "interior", "Tapicería, tablero, limpieza y daños visibles...")}{photoField("Fotos del interior", "interior")}{note("Indicadores del tablero", "dashboard", "Luces de advertencia encendidas u observaciones...")}{photoField("Fotos del tablero", "dashboard")}</div>,
    <div key="inventory"><p className="mb-4 text-sm text-slate-500">Indica si cada elemento está presente, ausente o no fue revisado.</p><div className="grid gap-3 sm:grid-cols-2">{items.map((item) => <label key={item} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><span className="text-sm font-semibold text-slate-700">{item}</span><select aria-label={item} className="h-10 max-w-[145px] rounded-lg border border-slate-200 bg-white px-2 text-sm" value={inventory[item] ?? ""} onChange={(e) => setInventory((current) => ({ ...current, [item]: e.target.value }))}><option value="">Sin revisar</option><option>Presente</option><option>Ausente</option><option>No aplica</option></select></label>)}</div><div className="mt-5 space-y-5">{field("Cantidad de llaves entregadas", "keys", { type: "number" })}{note("Otros objetos dentro del vehículo", "otherItems", "Describe los objetos y su ubicación...")}{photoField("Fotos de objetos y accesorios", "objects")}{note("Observaciones adicionales", "observations", "Detalles acordados durante la recepción...")}</div></div>,
    <div key="review"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[["Vehículo", data.plate || "Sin placa"], ["Kilometraje", data.mileage ? `${data.mileage} km` : "Sin registrar"], ["Combustible", data.fuel || "Sin registrar"], ["Fotografías", String(photos.length)]].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p><p className="mt-2 text-lg font-bold">{value}</p></div>)}</div><div className={cn("mt-6 rounded-2xl border p-5", missing.length ? "border-amber-200 bg-amber-50 text-amber-950" : "border-emerald-200 bg-emerald-50 text-emerald-950")}><div className="flex gap-3">{missing.length ? <AlertTriangle className="size-5 shrink-0" /> : <Check className="size-5 shrink-0" />}<div><p className="font-bold">{missing.length ? "Información pendiente" : "Datos principales completos"}</p>{missing.length > 0 && <p className="mt-1 text-sm">{missing.join(", ")}.</p>}</div></div></div>{publicPhotoTesting && <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">Las fotografías de esta prueba se guardan en un espacio público. Usa solo imágenes de prueba sin datos de clientes.</div>}</div>,
  ];
  const descriptions = ["Registra al cliente, el vehículo y el motivo de su visita.", "Documenta las condiciones observadas al recibir el vehículo.", "Registra los accesorios y objetos entregados con el vehículo.", "Comprueba los datos principales de la recepción."];
  if (saved) return <main className="grid min-h-[100svh] place-items-center bg-[#f4f7fb] p-4 text-slate-950"><div className="w-full max-w-lg rounded-2xl border border-emerald-200 bg-white p-6 shadow-xl"><Check className="size-8 text-emerald-700" /><h1 className="mt-4 text-2xl font-bold">Recepción registrada</h1><p className="mt-2 text-sm text-slate-600">Se guardó la recepción del vehículo {data.plate}.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/sistema" className="inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-4 font-semibold text-white">Volver al panel</Link><button type="button" onClick={() => window.location.reload()} className="min-h-11 rounded-xl border border-slate-300 px-4 font-semibold">Nueva recepción</button></div></div></main>;
  return <main aria-busy={submitting} className="min-h-[100svh] bg-[#f4f7fb] text-slate-950">{submitting && <div role="status" className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-4"><p className="rounded-2xl bg-white px-6 py-5 text-sm font-bold text-slate-950 shadow-xl">Guardando recepción y fotografías…</p></div>}<header className="sticky top-0 z-30 border-b border-slate-200 bg-[#061426] text-white"><div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:px-6 sm:py-4 lg:px-8"><div className="flex min-w-0 items-center gap-2 sm:gap-3"><Link href="/sistema" aria-label="Volver al panel del sistema" className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/15 text-white/80 hover:bg-white/10"><ArrowLeft className="size-5" /></Link><div className="min-w-0"><p className="truncate text-sm font-bold sm:text-base">Brun Grupo Motriz</p><p className="truncate text-xs text-blue-200">Sistema de gestión del taller</p></div></div><div className="flex shrink-0 items-center gap-2 sm:gap-3"><PwaInstallButton /><div className="hidden text-right sm:block"><p className="text-xs text-white/55">Estado</p><p className="text-sm font-semibold text-amber-300">Borrador</p></div><Button type="button" variant="outline" aria-label="Guardar borrador" className="size-11 border-white/20 bg-white/5 px-0 text-white hover:bg-white/10 hover:text-white sm:h-10 sm:w-auto sm:px-3" onClick={saveDraft}><Save /><span className="hidden sm:inline">Guardar</span></Button></div></div></header><div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8"><div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-bold text-blue-700">RECEPCIÓN DE VEHÍCULO</p><h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Ingreso al taller</h1><p className="mt-2 text-sm text-slate-500">Registro del vehículo y su estado al momento de la entrega.</p></div><div className="w-full rounded-xl border border-slate-200 bg-white p-3 sm:max-w-xs"><div className="mb-2 flex justify-between text-xs font-semibold"><span className="text-slate-500">Avance de datos principales</span><span className="text-blue-700">{completion}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-700 transition-all" style={{ width: `${completion}%` }} /></div>{savedAt && <p className="mt-2 text-[11px] text-slate-400">Guardado localmente a las {new Date(savedAt).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" })}</p>}{saveError && <p role="alert" className="mt-2 text-xs text-red-700">{saveError}</p>}</div></div><div className="grid min-w-0 gap-4 sm:gap-6 lg:grid-cols-[230px_minmax(0,1fr)]"><nav aria-label="Secciones de recepción" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-2 sm:p-3 lg:self-start"><div className="grid grid-cols-3 gap-2 lg:flex lg:flex-col">{steps.map((item, index) => { const Icon = item.icon; return <button key={item.label} type="button" aria-current={step === index ? "step" : undefined} onClick={() => setStep(index)} className={cn("flex min-h-12 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-[11px] font-semibold leading-tight transition sm:text-xs lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:py-3 lg:text-left lg:text-sm", step === index ? "bg-blue-700 text-white shadow-lg shadow-blue-700/20" : "text-slate-500 hover:bg-slate-50 hover:text-slate-950")}><span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", step === index ? "bg-white/15" : "bg-slate-100")}><Icon className="size-4" /></span><span className="max-w-full truncate">{item.label}</span></button>; })}</div></nav><section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-950/[0.035] sm:rounded-3xl sm:p-7 lg:p-9"><div className="mb-6"><p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Paso {step + 1} de {steps.length}</p><h2 className="text-2xl font-bold tracking-tight">{["Datos de ingreso", "Estado del vehículo", "Inventario y objetos", "Revisión de la recepción"][step]}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{descriptions[step]}</p></div>{content[step]}{step === steps.length - 1 && submitMessage && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800">{submitMessage}</p>}<div className="sticky bottom-0 z-20 -mx-4 mt-7 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur sm:static sm:mx-0 sm:mt-9 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-5"><Button type="button" variant="ghost" className="h-11" disabled={step === 0} onClick={() => setStep((current) => current - 1)}><ChevronLeft /> Anterior</Button>{step < steps.length - 1 ? <Button type="button" className="h-10 px-4" onClick={() => setStep((current) => current + 1)}>Continuar <ChevronRight /></Button> : <Button type="button" className="h-11" disabled={submitting || saved || missing.length > 0 || photoState.pending > 0} onClick={submitReception}><Check /> {saved ? "Recepción registrada" : submitting ? "Guardando…" : "Finalizar recepción"}</Button>}</div></section></div></div></main>;
}
