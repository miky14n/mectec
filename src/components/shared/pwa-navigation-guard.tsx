"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PublicNavbar } from "@/components/shared/public-navbar";

function isSystemPath(pathname: string) {
  return pathname === "/sistema" || pathname.startsWith("/sistema/");
}

function isWorkshopPath(pathname: string) {
  return isSystemPath(pathname) ||
    pathname === "/ingresar" || pathname === "/recuperar-contrasena" ||
    pathname === "/sin-conexion";
}

export function PwaNavigationGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [standalone, setStandalone] = useState(false);
  const blocked = standalone && !isWorkshopPath(pathname);

  useEffect(() => {
    const displayMode = window.matchMedia("(display-mode: standalone), (display-mode: minimal-ui), (display-mode: fullscreen)");
    const updateMode = () => {
      setStandalone(displayMode.matches || ("standalone" in navigator && Boolean(navigator.standalone)));
    };
    updateMode();
    displayMode.addEventListener("change", updateMode);
    return () => displayMode.removeEventListener("change", updateMode);
  }, []);

  useEffect(() => {
    if (blocked) router.replace("/sistema");
  }, [blocked, router]);

  if (blocked) return null;

  const showPublicNavbar = !standalone && pathname !== "/mectec" && !isSystemPath(pathname);
  return (
    <>
      {showPublicNavbar && <PublicNavbar pathname={pathname} />}
      {children}
    </>
  );
}
