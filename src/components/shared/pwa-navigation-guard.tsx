"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function isWorkshopPath(pathname: string) {
  return pathname === "/sistema" || pathname.startsWith("/sistema/") ||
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

  return blocked ? null : children;
}
