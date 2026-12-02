import { redirect } from "next/navigation";
import QrGenerator from "@/components/shared/qr-generator";
import { canManage, getWorkshopAccess } from "@/server/access";

export const metadata = { title: "Crear QR de vehículo | Brun Grupo Motriz", robots: { index: false, follow: false } };

export default async function VehicleQrPage() {
  const access = await getWorkshopAccess();
  if (!access || !canManage(access.role)) redirect("/sistema");
  return <QrGenerator />;
}
