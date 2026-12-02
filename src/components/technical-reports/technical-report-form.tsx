"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Plus,
  Save,
  Trash2,
  Upload,
  UserRound,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { put } from "@vercel/blob/client";
import { Button } from "@/components/ui/button";
import { PwaInstallButton } from "@/components/shared/pwa-install-button";
import { cn } from "@/lib/utils";
import { SessionPhotoField, useSessionPhotos } from "@/components/shared/session-photos";
import { technicalReportSchema } from "@/schemas/technical-report.schema";
import { reportSubmissionSchema } from "@/schemas/report-submission.schema";
import { hasPdfSignature } from "@/lib/pdf-signature";
import { reportPdfFilename } from "@/lib/report-pdf-filename";

type Visit = { id: string; received_at: string; request_date: string; entry_reason: string; mileage: number; plate: string; brand: string | null; model: string; model_year: number | null; vin: string | null; customer_name: string; contact: string | null; status: string | null };

type Symptom = { id: string; description: string };
type Finding = {
  id: string;
  type: "Falla detectada" | "Trabajo realizado" | "Observación";
  system: string;
  description: string;
  severity: "Informativo" | "Leve" | "Importante" | "Crítico";
  status: "Detectado" | "Pendiente" | "Reparado" | "No autorizado";
};
type Recommendation = {
  id: string;
  description: string;
  priority: "Inmediata" | "Próxima visita" | "Preventiva";
};
const steps = [
  { label: "Servicio", icon: ClipboardCheck },
  { label: "Síntomas", icon: AlertTriangle },
  { label: "Sistemas", icon: Wrench },
  { label: "Resultado de escáner", icon: FileText },
  { label: "Recomendaciones", icon: FileText },
  { label: "Revisión", icon: Check },
] as const;

const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10";
const textareaClass = cn(inputClass, "min-h-28 resize-y py-3");
const labelClass = "mb-1.5 block text-sm font-semibold text-slate-700";

const makeId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;

const initialSymptoms: Symptom[] = [{ id: "symptom-1", description: "" }];
const initialFindings: Finding[] = [
  {
    id: "finding-1",
    type: "Falla detectada",
    system: "",
    description: "",
    severity: "Importante",
    status: "Detectado",
  },
];
const initialRecommendations: Recommendation[] = [
  { id: "recommendation-1", description: "", priority: "Próxima visita" },
];

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className={labelClass}>
        {label}
        {required && <span className="ml-1 text-red-600">*</span>}
      </span>
      {children}
    </label>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-6">
      <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-blue-700">
        {eyebrow}
      </p>
      <h2 className="text-2xl font-bold tracking-tight text-slate-950">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
    </div>
  );
}

export default function ReportForm({ authorId, technicians, initialNumbers, publicPhotoTesting }: { authorId: string; technicians: { id: string; name: string }[]; initialNumbers: { reportNumber: string; workOrder: string }; publicPhotoTesting: boolean }) {
  const [reportId, setReportId] = useState("");
  const [technicianId, setTechnicianId] = useState(authorId);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [finished, setFinished] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFilename, setPreviewFilename] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [scannerFile, setScannerFile] = useState<{ id: string; file: File } | null>(null);
  const [scannerNeedsReselect, setScannerNeedsReselect] = useState(false);
  const [scannerChecking, setScannerChecking] = useState(false);
  const scannerVersion = useRef(0);
  const [savedNumbers, setSavedNumbers] = useState<{ reportNumber: string; workOrder: string } | null>(null);
  const searchVersion = useRef(0);
  const [currentStep, setCurrentStep] = useState(0);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [validationAttempted, setValidationAttempted] = useState(false);
  const [service, setService] = useState({
    reportNumber: initialNumbers.reportNumber,
    workOrder: initialNumbers.workOrder,
    requestDate: "",
    serviceDate: "",
    servicePlace: "Brun Grupo Motriz",
    technician: "",
    serviceDescription: "Mantenimiento preventivo",
    customerName: "",
    contact: "",
    plate: "",
    brand: "",
    model: "",
    year: "",
    vin: "",
    mileage: "",
  });
  const [symptoms, setSymptoms] = useState<Symptom[]>(initialSymptoms);
  const [findings, setFindings] = useState<Finding[]>(initialFindings);
  const [legacyAnalysis, setLegacyAnalysis] = useState("");
  const [systemAnalyses, setSystemAnalyses] = useState<Record<string, string>>({});
  const [recommendations, setRecommendations] =
    useState<Recommendation[]>(initialRecommendations);
  const photoState = useSessionPhotos();
  const { photos } = photoState;
  const systems = Array.from(new Set([...findings.map((finding) => finding.system).filter(Boolean), ...Object.keys(systemAnalyses), ...photos.map((photo) => photo.section).filter((section) => section !== "vehicle")]));

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  useEffect(() => {
    setReportId(crypto.randomUUID());
    setService((current) => ({ ...current, technician: technicians.find((person) => person.id === authorId)?.name ?? "" }));
    const draft = window.localStorage.getItem("brun-technical-report-draft");
    if (!draft) {
      const now = new Date();
      const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      // La fecha local se establece después de la hidratación y no reemplaza una fecha introducida.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setService((current) => current.serviceDate ? current : { ...current, serviceDate: localDate });
      return;
    }
    try {
      const parsed = JSON.parse(draft);
      if (parsed.authorId && parsed.authorId !== authorId) { setMessage("Hay un borrador de otra cuenta en este navegador. Inicia sesión con esa cuenta para recuperarlo."); return; }
      if (parsed.reportId) setReportId(parsed.reportId);
      if (parsed.technicianId) setTechnicianId(parsed.technicianId);
      if (parsed.visit) setVisit(parsed.visit);
      if (parsed.hasScannerFile) setScannerNeedsReselect(true);
      // El borrador se recupera del navegador después de la hidratación.
      setService({ ...(parsed.service ?? service), ...initialNumbers });
      setSymptoms(parsed.symptoms?.length ? parsed.symptoms : initialSymptoms);
      setFindings(parsed.findings?.length ? parsed.findings : initialFindings);
      setLegacyAnalysis(parsed.legacyAnalysis ?? parsed.analysis ?? "");
      setSystemAnalyses(parsed.systemAnalyses ?? {});
      setRecommendations(
        parsed.recommendations?.length ? parsed.recommendations : initialRecommendations,
      );
      setSavedAt(parsed.savedAt ?? null);
    } catch {
      setMessage("No se pudo recuperar el borrador guardado en este navegador.");
    }
    // El borrador se hidrata una sola vez al abrir la vista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const completion = useMemo(() => {
    const checks = [
      service.customerName,
      service.plate,
      service.model,
      service.mileage,
      service.technician,
      findings.some((item) => item.description.trim()),
      Object.values(systemAnalyses).some((value) => value.trim()) || legacyAnalysis,
      recommendations.some((item) => item.description.trim()),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [legacyAnalysis, systemAnalyses, findings, recommendations, service, symptoms]);

  function updateService(field: keyof typeof service, value: string) {
    setService((current) => ({ ...current, [field]: value }));
  }

  function saveDraft() {
    const timestamp = new Date().toISOString();
    try {
    const existing = window.localStorage.getItem("brun-technical-report-draft");
    if (existing) {
      const parsed = JSON.parse(existing);
      if (parsed.authorId && parsed.authorId !== authorId) { setMessage("Hay un borrador de otra cuenta en este navegador; no se sobrescribirá."); return false; }
    }
    window.localStorage.setItem(
      "brun-technical-report-draft",
      JSON.stringify({ authorId, reportId, technicianId, visit, service, symptoms, findings, legacyAnalysis, systemAnalyses, recommendations, hasScannerFile: !!scannerFile || scannerNeedsReselect, savedAt: timestamp }),
    );
    setSavedAt(timestamp); return true; } catch { setMessage("No se pudo guardar el borrador en este navegador."); return false; }
  }

  function validateReport() {
    setValidationAttempted(true);
    const result = technicalReportSchema.safeParse({
      service,
      symptoms: symptoms.filter((item) => item.description.trim()),
      findings,
      systemAnalyses,
      legacyAnalysis,
      recommendations,
      attachments: photos.map(({ id, name, caption, section }) => ({ id, fileName: name, caption, section })),
    });

    if (result.success && visit && technicianId && !legacyAnalysis.trim() && !photoState.pending && !scannerNeedsReselect && !scannerChecking) {
      setValidationErrors([]);
      return true;
    }

    setValidationErrors([...(result.success ? [] : result.error.issues.map((issue) => issue.message)), ...(!visit ? ["Busca la placa y selecciona un ingreso."] : []), ...(!technicianId ? ["Selecciona el mecánico responsable."] : []), ...(legacyAnalysis.trim() ? ["Distribuye el análisis anterior en los sistemas y vacía el campo anterior."] : []), ...(photoState.pending ? ["Espera a que terminen de optimizarse las fotografías."] : []), ...(scannerNeedsReselect ? ["Vuelve a seleccionar el PDF del escáner o quítalo del borrador."] : []), ...(scannerChecking ? ["Espera a que termine la validación del PDF."] : [])]);
    return false;
  }

  async function searchVisits() {
    const version = ++searchVersion.current;
    setSearching(true); setMessage(""); setVisit(null); setVisits([]);
    try {
      const response = await fetch("/api/sistema/informes/ingresos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plate: service.plate }) });
      const data = await response.json();
      if (version !== searchVersion.current) return;
      if (!response.ok) throw new Error(data.error || "No se pudieron buscar los ingresos.");
      setVisits(data.visits);
      if (!data.visits.length) setMessage("No se encontraron ingresos para esta placa. Registra primero una recepción.");
    } catch (error) { if (version === searchVersion.current) setMessage(error instanceof Error ? error.message : "Error de conexión."); }
    finally { if (version === searchVersion.current) setSearching(false); }
  }

  function selectVisit(selected: Visit) {
    setVisit(selected); setMessage("");
    setService((current) => ({ ...current, plate: selected.plate, customerName: selected.customer_name, contact: selected.contact ?? "", brand: selected.brand ?? "", model: selected.model, year: selected.model_year ? String(selected.model_year) : "", vin: selected.vin ?? "", requestDate: selected.request_date, mileage: String(selected.mileage) }));
  }

  async function submitReport() {
    if (submitting || !validateReport() || !visit || !saveDraft()) return;
    setSubmitting(true); setMessage("");
    try {
      const raw = { id: reportId, visitId: visit.id, technicianId, service, symptoms: symptoms.filter((item) => item.description.trim()), findings, systemAnalyses, recommendations, photos: photos.map((photo) => ({ id: photo.id, section: photo.section, caption: photo.caption, pathname: photo.id })), scannerResult: scannerFile ? { id: scannerFile.id, name: scannerFile.file.name, pathname: scannerFile.id } : null };
      const valid = reportSubmissionSchema.safeParse(raw);
      if (!valid.success) throw new Error(valid.error.issues[0]?.message || "Revisa los datos del informe.");
      const uploaded = [];
      for (const photo of photos) {
        const response = await fetch("/api/sistema/informes/fotografias", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reportId, photoId: photo.id, type: "image/webp" }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "No se pudo preparar la fotografía.");
        if (!data.exists) await put(data.pathname, photo.file, { access: data.access, token: data.token, contentType: "image/webp" });
        uploaded.push({ id: photo.id, section: photo.section, caption: photo.caption, pathname: data.pathname });
      }
      let scannerResult = null;
      if (scannerFile) {
        const response = await fetch("/api/sistema/informes/escaner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reportId, fileId: scannerFile.id }) });
        const token = await response.json();
        if (!response.ok) throw new Error(token.error || "No se pudo preparar el PDF.");
        if (!token.exists) await put(token.pathname, scannerFile.file, { access: token.access, token: token.token, contentType: "application/pdf" });
        scannerResult = { id: scannerFile.id, name: scannerFile.file.name, pathname: token.pathname };
      }
      const response = await fetch("/api/sistema/informes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...raw, photos: uploaded, scannerResult }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar el informe.");
      setSavedNumbers({ reportNumber: data.reportNumber, workOrder: data.workOrder });
      setFinished(true);
      try { const draft = JSON.parse(window.localStorage.getItem("brun-technical-report-draft") || "null"); if (draft?.reportId === reportId && draft?.authorId === authorId) window.localStorage.removeItem("brun-technical-report-draft"); } catch { /* El informe ya quedó guardado. */ }
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo guardar el informe. Inténtalo de nuevo."); }
    finally { setSubmitting(false); }
  }

  async function previewReportPdf() {
    if (previewLoading) return;
    setPreviewLoading(true); setPreviewError("");
    try {
      const previewPhotos = [];
      for (const photo of photos) {
        const image = new window.Image();
        await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("No se pudo leer una fotografía.")); image.src = photo.preview; });
        const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("No se pudo preparar una fotografía.");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL("image/jpeg", 0.6);
        canvas.width = 0; canvas.height = 0;
        previewPhotos.push({ id: photo.id, section: photo.section, caption: photo.caption, image: data });
      }
      const report = { service, symptoms: symptoms.filter((item) => item.description.trim()), findings, systemAnalyses, legacyAnalysis, recommendations, attachments: photos.map(({ id, name, caption, section }) => ({ id, fileName: name, caption, section })) };
      const payload = JSON.stringify({ report, entryReason: visit?.entry_reason ?? "", photos: previewPhotos });
      if (new Blob([payload]).size > 3_500_000 || previewPhotos.some((photo) => photo.image.length > 500000)) throw new Error("Las fotografías son demasiado grandes para la vista previa. Reduce la cantidad y vuelve a intentarlo.");
      const response = await fetch("/api/sistema/informes/pdf/vista-previa", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload });
      if (!response.ok) { const data = await response.json().catch(() => null); throw new Error(data?.error || "No se pudo generar la vista previa."); }
      const url = URL.createObjectURL(await response.blob());
      const filename = reportPdfFilename(service.serviceDate, service.plate);
      setPreviewUrl(url);
      setPreviewFilename(filename);
      const link = document.createElement("a"); link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
    } catch (error) { setPreviewError(error instanceof Error ? error.message : "No se pudo generar la vista previa."); }
    finally { setPreviewLoading(false); }
  }

  async function downloadReportPdf() {
    setPdfLoading(true); setPdfError("");
    try {
      const response = await fetch(`/api/sistema/informes/pdf?informe=${encodeURIComponent(reportId)}`, { cache: "no-store" });
      if (!response.ok) { const data = await response.json().catch(() => null); throw new Error(data?.error || "No se pudo descargar el informe."); }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a"); link.href = url;
      link.download = response.headers.get("Content-Disposition")?.match(/filename="([^"\\]+)"/)?.[1] ?? reportPdfFilename(service.serviceDate, service.plate);
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { setPdfError(error instanceof Error ? error.message : "No se pudo descargar el informe."); }
    finally { setPdfLoading(false); }
  }

  if (finished) return (
    <main className="grid min-h-[100svh] place-items-center bg-[#f4f7fb] p-4 text-slate-950">
      <div role="status" className="w-full max-w-lg rounded-2xl border border-emerald-200 bg-white p-6 shadow-xl">
        <Check className="size-8 text-emerald-700" />
        <h1 className="mt-4 text-2xl font-bold">Informe guardado</h1>
        <p className="mt-2 text-sm text-slate-600">El informe quedó asociado al ingreso del vehículo {service.plate}.</p>
        <p className="mt-4 text-sm">Informe: <strong>{savedNumbers?.reportNumber || "Sin número"}</strong></p>
        <p className="mt-1 text-sm">Orden de trabajo: <strong>{savedNumbers?.workOrder || "Sin número"}</strong></p>
        {scannerFile && <a href={`/api/sistema/informes/escaner?informe=${encodeURIComponent(reportId)}`} className="mt-4 inline-block text-sm font-semibold text-blue-700 underline">Descargar resultado de escáner</a>}
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={downloadReportPdf} disabled={pdfLoading} className="inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-4 font-semibold text-white disabled:opacity-50">{pdfLoading ? "Preparando PDF…" : "Descargar informe PDF"}</button>
          <Link href="/sistema" className="inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-4 font-semibold text-white">Volver al panel</Link>
          <button type="button" onClick={() => window.location.reload()} className="min-h-11 rounded-xl border border-slate-300 px-4 font-semibold">Nuevo informe</button>
        </div>
        {pdfError && <p role="alert" className="mt-4 text-sm text-red-700">{pdfError}</p>}
      </div>
    </main>
  );

  const stepContent = [
    <div key="service">
      <SectionHeading
        eyebrow="Paso 1 de 6"
        title="Identificación del servicio"
        description="Busca la placa y selecciona el ingreso correspondiente para recuperar los datos del cliente y del vehículo."
      />
      <div className="mb-5 rounded-2xl border border-blue-200 bg-blue-50 p-4">
        <Field label="Placa" required><input className={cn(inputClass, "uppercase")} value={service.plate} onChange={(e) => { searchVersion.current++; setSearching(false); setVisit(null); setVisits([]); updateService("plate", e.target.value.toUpperCase()); }} placeholder="2129 UBL" /></Field>
        <Button type="button" className="mt-3" disabled={searching || submitting} onClick={searchVisits}>{searching ? "Buscando…" : "Buscar ingresos"}</Button>
        {visits.length > 0 && <div className="mt-4 space-y-2"><p className="text-sm font-semibold">Selecciona un ingreso:</p>{visits.map((item) => <button type="button" key={item.id} onClick={() => selectVisit(item)} className={cn("block w-full rounded-xl border p-3 text-left text-sm", visit?.id === item.id ? "border-blue-600 bg-white" : "border-slate-200 bg-white")}><strong>{item.request_date} · {item.plate}</strong><span className="block">{item.customer_name} · {item.entry_reason}</span></button>)}</div>}
        {visit && <p className="mt-3 text-sm text-blue-900">Ingreso seleccionado: {visit.request_date} · {visit.entry_reason}</p>}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
          <h3 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
            <ClipboardCheck className="size-5 text-blue-700" /> Servicio
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="N.º de informe">
              <input className={inputClass} value={service.reportNumber} readOnly />
            </Field>
            <Field label="Orden de trabajo">
              <input className={inputClass} value={service.workOrder} readOnly />
            </Field>
            <Field label="Fecha de solicitud">
              <input type="date" className={inputClass} value={service.requestDate} readOnly />
            </Field>
            <Field label="Fecha de atención" required>
              <input type="date" className={inputClass} value={service.serviceDate} onChange={(e) => updateService("serviceDate", e.target.value)} />
            </Field>
            <Field label="Lugar de atención">
              <input className={inputClass} value={service.servicePlace} onChange={(e) => updateService("servicePlace", e.target.value)} />
            </Field>
            <Field label="Mecánico responsable" required>
              <select className={inputClass} value={technicianId} onChange={(e) => { setTechnicianId(e.target.value); updateService("technician", technicians.find((person) => person.id === e.target.value)?.name ?? ""); }}><option value="">Seleccionar</option>{technicians.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Descripción general" required>
                <input className={inputClass} value={service.serviceDescription} onChange={(e) => updateService("serviceDescription", e.target.value)} />
              </Field>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">Numeración estimada; se confirma al guardar el informe.</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
          <h3 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
            <UserRound className="size-5 text-blue-700" /> Cliente y vehículo
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cliente" required>
              <input className={inputClass} value={service.customerName} readOnly />
            </Field>
            <Field label="Contacto">
              <input type="tel" className={inputClass} value={service.contact} readOnly />
            </Field>
            <Field label="Marca">
              <input className={inputClass} value={service.brand} readOnly />
            </Field>
            <Field label="Modelo" required>
              <input className={inputClass} value={service.model} readOnly />
            </Field>
            <Field label="Año">
              <input type="number" className={inputClass} value={service.year} readOnly />
            </Field>
            <Field label="VIN / chasis">
              <input className={inputClass} value={service.vin} readOnly />
            </Field>
            <Field label="Kilometraje" required>
              <div className="relative">
                <input type="number" inputMode="numeric" className={cn(inputClass, "pr-12")} value={service.mileage} onChange={(e) => updateService("mileage", e.target.value)} placeholder="257455" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">KM</span>
              </div>
            </Field>
          </div>
          <div className="mt-4"><SessionPhotoField label="Foto del vehículo" section="vehicle" {...photoState} /></div>
        </div>
      </div>
    </div>,

    <div key="symptoms">
      <SectionHeading
        eyebrow="Paso 2 de 6"
        title="Síntomas reportados"
        description="El motivo del ingreso ya está registrado. Agrega síntomas adicionales solo cuando sea necesario."
      />
      {visit && <p className="mb-4 rounded-xl bg-blue-50 p-4 text-sm"><strong>Motivo del ingreso:</strong> {visit.entry_reason}</p>}
      <div className="space-y-3">
        {symptoms.map((symptom, index) => (
          <div key={symptom.id} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue-50 text-sm font-bold text-blue-700">{index + 1}</span>
            <textarea
              className={cn(textareaClass, "min-h-20 flex-1")}
              value={symptom.description}
              onChange={(e) => setSymptoms((current) => current.map((item) => item.id === symptom.id ? { ...item, description: e.target.value } : item))}
              placeholder="Ej.: Ruido al frenar y vibración en el pedal..."
            />
            <button type="button" aria-label="Eliminar síntoma" className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => setSymptoms((current) => current.length === 1 ? current : current.filter((item) => item.id !== symptom.id))}>
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
      </div>
      <Button type="button" variant="outline" className="mt-4 h-10" onClick={() => setSymptoms((current) => [...current, { id: makeId(), description: "" }])}>
        <Plus /> Agregar síntoma
      </Button>
    </div>,

    <div key="findings">
      <SectionHeading eyebrow="Paso 3 de 6" title="Trabajos y análisis por sistema" description="Agrupa cada falla o trabajo con el análisis y las fotografías del mismo sistema." />
      <div className="space-y-5">
        {systems.map((system) => (
          <section key={system} className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
            <h3 className="text-lg font-bold text-slate-950">{system}</h3>
            {findings.filter((finding) => finding.system === system).map((finding, index) => (
              <article key={finding.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-4 flex items-center justify-between"><h4 className="font-bold text-slate-900">Registro {index + 1}</h4><button type="button" aria-label="Eliminar registro" className="grid size-10 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => setFindings((current) => current.filter((item) => item.id !== finding.id))}><Trash2 className="size-4" /></button></div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Tipo"><select className={inputClass} value={finding.type} onChange={(e) => setFindings((current) => current.map((item) => item.id === finding.id ? { ...item, type: e.target.value as Finding["type"] } : item))}><option>Falla detectada</option><option>Trabajo realizado</option><option>Observación</option></select></Field>
                  <Field label="Severidad"><select className={inputClass} value={finding.severity} onChange={(e) => setFindings((current) => current.map((item) => item.id === finding.id ? { ...item, severity: e.target.value as Finding["severity"] } : item))}><option>Informativo</option><option>Leve</option><option>Importante</option><option>Crítico</option></select></Field>
                  <Field label="Estado"><select className={inputClass} value={finding.status} onChange={(e) => setFindings((current) => current.map((item) => item.id === finding.id ? { ...item, status: e.target.value as Finding["status"] } : item))}><option>Detectado</option><option>Pendiente</option><option>Reparado</option><option>No autorizado</option></select></Field>
                  <div className="sm:col-span-2 lg:col-span-3"><Field label="Descripción" required><textarea className={cn(textareaClass, "min-h-24")} value={finding.description} onChange={(e) => setFindings((current) => current.map((item) => item.id === finding.id ? { ...item, description: e.target.value } : item))} placeholder="Describe la falla o el trabajo..." /></Field></div>
                </div>
              </article>
            ))}
            <Button type="button" variant="outline" onClick={() => setFindings((current) => [...current, { id: makeId(), type: "Falla detectada", system, description: "", severity: "Importante", status: "Detectado" }])}><Plus /> Agregar registro</Button>
            <Field label="Causa y análisis técnico" required><textarea className={textareaClass} value={systemAnalyses[system] ?? ""} onChange={(e) => setSystemAnalyses((current) => ({ ...current, [system]: e.target.value }))} placeholder="Describe el análisis de este sistema..." /></Field>
            <SessionPhotoField label={`Fotos de ${system}`} section={system} {...photoState} />
          </section>
        ))}
        {findings.filter((finding) => !finding.system).map((finding) => <div key={finding.id} className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-sm font-semibold text-amber-950">Asigna un sistema a este registro{finding.description ? `: ${finding.description}` : ""}.</p><Field label="Sistema" required><select className={inputClass} value={finding.system} onChange={(e) => setFindings((current) => current.map((item) => item.id === finding.id ? { ...item, system: e.target.value } : item))}><option value="">Seleccionar</option>{["Motor", "Frenos", "Suspensión", "Dirección", "Transmisión", "Refrigeración", "Electricidad", "Carrocería", "Otro"].map((system) => <option key={system}>{system}</option>)}</select></Field></div>)}
      </div>
      <Button type="button" variant="outline" className="mt-4 h-10" onClick={() => setFindings((current) => [...current, { id: makeId(), type: "Falla detectada", system: "", description: "", severity: "Importante", status: "Detectado" }])}><Plus /> Agregar sistema</Button>
      {legacyAnalysis && <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="mb-2 text-sm text-amber-950">Análisis del borrador anterior. Distribúyelo en los sistemas correspondientes; se conservará aquí.</p><Field label="Análisis anterior"><textarea className={textareaClass} value={legacyAnalysis} onChange={(e) => setLegacyAnalysis(e.target.value)} /></Field></div>}
    </div>,

    <div key="scanner">
      <SectionHeading eyebrow="Paso 4 de 6" title="Resultado de escáner" description="Adjunta opcionalmente el resultado del escáner en formato PDF, de hasta 10 MB." />
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <p className={labelClass}>Documento PDF</p>
        <label htmlFor="scanner-pdf" className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700 sm:w-auto">
          <Upload className="size-5" aria-hidden="true" />
          {scannerChecking ? "Validando PDF…" : scannerFile ? "Cambiar documento PDF" : "Seleccionar documento PDF"}
        <input id="scanner-pdf" type="file" accept="application/pdf,.pdf" disabled={scannerChecking} className="sr-only" onChange={async (event) => {
          const file = event.target.files?.[0]; event.target.value = "";
          if (!file) return;
          const version = ++scannerVersion.current; setScannerChecking(true); setMessage("");
          try {
            if (file.size > 10 * 1024 * 1024 || file.size < 5 || file.name.length > 255 || !file.name.toLowerCase().endsWith(".pdf") || !hasPdfSignature(new Uint8Array(await file.slice(0, 5).arrayBuffer()))) throw new Error("Selecciona un PDF válido de hasta 10 MB.");
            if (version === scannerVersion.current) { setScannerFile({ id: crypto.randomUUID(), file }); setScannerNeedsReselect(false); }
          } catch (error) { if (version === scannerVersion.current) setMessage(error instanceof Error ? error.message : "No se pudo validar el PDF."); }
          finally { if (version === scannerVersion.current) setScannerChecking(false); }
        }} />
        </label>
        <p className="mt-2 text-xs text-slate-500">Formato PDF · máximo 10 MB</p>
        {scannerFile && <div className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-white p-4"><FileText className="mt-0.5 size-5 shrink-0 text-emerald-700" aria-hidden="true" /><div className="min-w-0"><p className="text-sm font-semibold text-emerald-800">Documento seleccionado</p><p className="mt-1 break-all text-sm text-slate-700">{scannerFile.file.name}</p></div></div>}
        {scannerNeedsReselect && <p role="alert" className="mt-3 text-sm text-amber-800">El borrador tenía un PDF. Selecciónalo de nuevo o quítalo para continuar.</p>}
        {(scannerFile || scannerNeedsReselect) && <button type="button" className="mt-3 text-sm font-semibold text-red-700 underline" onClick={() => { scannerVersion.current++; setScannerChecking(false); setScannerFile(null); setScannerNeedsReselect(false); }}>Quitar PDF</button>}
        <p className="mt-3 text-sm text-slate-600">El PDF permanece en esta sesión hasta guardar el informe; no se incluye en el borrador local ni en la consulta pública por QR.</p>
        {publicPhotoTesting && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">El almacenamiento de pruebas es público. Adjunta únicamente archivos de prueba sin datos reales.</p>}
      </div>
    </div>,

    <div key="analysis">
      <SectionHeading
        eyebrow="Paso 5 de 6"
        title="Recomendaciones"
        description="Registra las acciones recomendadas al propietario."
      />
      <div className="mt-7 border-t border-slate-200 pt-7">
        <h3 className="mb-4 text-lg font-bold text-slate-950">Recomendaciones</h3>
        <div className="space-y-3">
          {recommendations.map((recommendation, index) => (
            <div key={recommendation.id} className="grid gap-3 rounded-2xl border border-slate-200 p-4 md:grid-cols-[1fr_180px_auto]">
              <textarea className={cn(textareaClass, "min-h-20")} value={recommendation.description} onChange={(e) => setRecommendations((current) => current.map((item) => item.id === recommendation.id ? { ...item, description: e.target.value } : item))} placeholder={`Recomendación ${index + 1}`} />
              <select className={inputClass} value={recommendation.priority} onChange={(e) => setRecommendations((current) => current.map((item) => item.id === recommendation.id ? { ...item, priority: e.target.value as Recommendation["priority"] } : item))}>
                <option>Inmediata</option><option>Próxima visita</option><option>Preventiva</option>
              </select>
              <button type="button" aria-label="Eliminar recomendación" className="grid size-11 place-items-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => setRecommendations((current) => current.length === 1 ? current : current.filter((item) => item.id !== recommendation.id))}>
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
        <Button type="button" variant="outline" className="mt-4 h-10" onClick={() => setRecommendations((current) => [...current, { id: makeId(), description: "", priority: "Próxima visita" }])}>
          <Plus /> Agregar recomendación
        </Button>
      </div>
    </div>,

    <div key="review">
      <SectionHeading
        eyebrow="Paso 6 de 6"
        title="Revisión del informe"
        description="Comprueba el contenido antes de guardar el informe."
      />
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Vehículo", service.plate || "Sin placa", `${service.brand} ${service.model}`.trim() || "Sin modelo"],
          ["Síntomas", symptoms.filter((item) => item.description.trim()).length.toString(), "reportados"],
          ["Registros", findings.filter((item) => item.description.trim()).length.toString(), "trabajos o fallas"],
          ["Evidencias", photos.length.toString(), "fotografías"],
        ].map(([label, value, detail]) => (
          <div key={label} className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
            <p className="mt-2 break-words text-2xl font-bold text-slate-950 [overflow-wrap:anywhere]">{value}</p>
            <p className="mt-1 break-words text-sm text-slate-500 [overflow-wrap:anywhere]">{detail}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4"><h3 className="font-bold text-slate-950">Sistemas registrados</h3>{systems.length ? <ul className="mt-2 space-y-1 text-sm text-slate-600 [overflow-wrap:anywhere]">{systems.map((system) => <li key={system}>{system}: {findings.filter((item) => item.system === system).length} registros · {photos.filter((photo) => photo.section === system).length} fotos</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Sin sistemas registrados.</p>}</div>
      <p className="mt-4 text-sm text-slate-600 [overflow-wrap:anywhere]">Resultado de escáner: {scannerFile?.file.name || (scannerNeedsReselect ? "Pendiente de volver a seleccionar" : "Sin adjunto")}</p>
      <div className="mt-6 min-w-0 rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:p-5">
        <h3 className="font-bold text-slate-950">Vista previa del informe PDF</h3>
        <p className="mt-1 text-sm text-slate-600">Revisa el borrador antes de guardar. Los números definitivos se asignan al finalizar; el PDF del escáner se mantiene por separado.</p>
        <Button type="button" className="mt-4 min-h-11 max-w-full whitespace-normal px-4 text-center" disabled={previewLoading || submitting || photoState.pending > 0} onClick={previewReportPdf}>{previewLoading ? "Preparando PDF…" : "Descargar borrador PDF"}</Button>
        {previewError && <p role="alert" className="mt-3 text-sm text-red-700 [overflow-wrap:anywhere]">{previewError}</p>}
        {previewUrl && <div className="mt-4 min-w-0"><p className="mb-3 text-sm text-slate-600">Si modificas el formulario, actualiza la vista previa para ver los cambios.</p><iframe title="Vista previa del informe técnico en PDF" src={previewUrl} className="block h-[60vh] min-h-80 w-full max-w-full rounded-xl border border-slate-200 bg-white" /><div className="mt-3 flex min-w-0 flex-wrap gap-4 text-sm font-semibold text-blue-700"><a href={previewUrl} target="_blank" rel="noreferrer" className="underline">Abrir vista previa</a><a href={previewUrl} download={previewFilename} className="underline">Descargar borrador PDF</a></div></div>}
      </div>
      <div className={cn(
        "mt-6 rounded-2xl border p-5",
        !validationAttempted
          ? "border-amber-200 bg-amber-50 text-amber-950"
          : validationErrors.length === 0
          ? "border-emerald-200 bg-emerald-50 text-emerald-950"
          : "border-red-200 bg-red-50 text-red-950",
      )}>
        <div className="flex gap-3">
          {validationAttempted && validationErrors.length === 0 ? (
            <Check className="mt-0.5 size-5 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          )}
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="font-bold">
              {!validationAttempted
                ? "Valida el informe antes de finalizar"
                : validationErrors.length === 0
                ? "La información cumple el esquema"
                : "Hay información pendiente"}
            </p>
            {!validationAttempted && (
              <button type="button" className="mt-2 text-sm font-semibold underline" onClick={validateReport}>
                Ejecutar validación
              </button>
            )}
            {validationAttempted && validationErrors.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {[...new Set(validationErrors)].map((error) => <li key={error}>{error}</li>)}
              </ul>
            )}
          </div>
        </div>
      </div>
      {publicPhotoTesting && <p className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-950">El almacenamiento de fotografías es público en este entorno de pruebas. Usa únicamente datos e imágenes de prueba.</p>}
    </div>,
  ];

  return (
    <main className="min-h-[100svh] bg-[#f4f7fb] text-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-[#061426] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 sm:py-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link href="/sistema" aria-label="Volver al panel del sistema" className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/15 text-white/80 hover:bg-white/10 hover:text-white"><ArrowLeft className="size-5" /></Link>
            <div className="min-w-0"><p className="truncate text-sm font-bold sm:text-base">Brun Grupo Motriz</p><p className="truncate text-xs text-blue-200">Sistema de gestión del taller</p></div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <PwaInstallButton />
            <div className="hidden text-right sm:block"><p className="text-xs text-white/55">Estado</p><p className="text-sm font-semibold text-amber-300">Borrador</p></div>
            <Button type="button" variant="outline" aria-label="Guardar borrador" title="Guardar borrador" disabled={submitting} className="size-11 shrink-0 border-white/20 bg-white/5 px-0 text-white hover:bg-white/10 hover:text-white sm:h-10 sm:w-auto sm:px-3" onClick={saveDraft}><Save /><span className="hidden sm:inline">Guardar</span></Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        {message && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{message}</p>}
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="min-w-0"><p className="text-sm font-bold text-blue-700">INFORME TÉCNICO</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Nuevo reporte de servicio</h1><p className="mt-2 text-sm text-slate-500">Trabajos realizados, hallazgos y recomendaciones para el propietario.</p></div>
          <div className="w-full min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:max-w-xs">
            <div className="mb-2 flex justify-between text-xs font-semibold"><span className="text-slate-500">Avance del contenido</span><span className="text-blue-700">{completion}%</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-700 transition-all" style={{ width: `${completion}%` }} /></div>
            {savedAt && <p className="mt-2 text-[11px] text-slate-400">Guardado localmente a las {new Date(savedAt).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" })}</p>}
          </div>
        </div>

        <div className="grid min-w-0 gap-4 sm:gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
          <nav aria-label="Secciones del informe" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-2 sm:p-3 lg:self-start">
            <div className="grid grid-cols-3 gap-2 lg:flex lg:flex-col">
              {steps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <button key={step.label} type="button" aria-current={currentStep === index ? "step" : undefined} onClick={() => {
                    if (index === steps.length - 1) validateReport();
                    setCurrentStep(index);
                  }} className={cn("flex min-h-12 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-[11px] font-semibold leading-tight transition sm:text-xs lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:py-3 lg:text-sm lg:text-left", currentStep === index ? "bg-blue-700 text-white shadow-lg shadow-blue-700/20" : "text-slate-500 hover:bg-slate-50 hover:text-slate-950")}>
                    <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", currentStep === index ? "bg-white/15" : "bg-slate-100")}><Icon className="size-4" /></span>
                    <span className="max-w-full truncate">{step.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-950/[0.035] sm:rounded-3xl sm:p-7 lg:p-9">
            <fieldset disabled={submitting} className="min-w-0 w-full">{stepContent[currentStep]}</fieldset>
            <div className="sticky bottom-0 z-20 -mx-4 mt-7 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur sm:static sm:mx-0 sm:mt-9 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-5 sm:backdrop-blur-none">
              <Button type="button" variant="ghost" className="h-11 min-w-0 gap-1 px-2 sm:gap-1.5 sm:px-2.5" disabled={currentStep === 0} onClick={() => setCurrentStep((step) => Math.max(0, step - 1))}><ChevronLeft /> Anterior</Button>
              {currentStep < steps.length - 1 ? (
                <Button type="button" className="h-10 px-4" onClick={() => {
                  if (currentStep === steps.length - 2) validateReport();
                  setCurrentStep((step) => Math.min(steps.length - 1, step + 1));
                }}>Continuar <ChevronRight /></Button>
              ) : (
                <Button type="button" className="h-11 gap-2 px-3 sm:px-4" disabled={submitting || photoState.pending > 0 || scannerChecking} onClick={submitReport}>{submitting ? "Guardando…" : "Finalizar informe"}</Button>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
