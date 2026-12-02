import type { Metadata } from "next";
import VehicleReceptionForm from "@/components/vehicle-receptions/vehicle-reception-form";
import { getWorkshopAccess } from "@/server/access";
import { redirect } from "next/navigation";
import { receptionBlobAccess } from "@/server/reception-storage";

export const metadata: Metadata = {
  title: "Ingreso de vehículo | Brun Grupo Motriz",
  description: "Ficha de recepción y estado del vehículo al ingresar al taller.",
  robots: { index: false, follow: false },
};

export default async function NewVehicleReceptionPage() {
  const access = await getWorkshopAccess();
  if (!access) redirect("/sistema");
  return <VehicleReceptionForm receiverName={access.name} publicPhotoTesting={receptionBlobAccess() === "public"} />;
}
