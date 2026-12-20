import Image from "next/image";
import type { BlindGuardRange } from "./data";

export function BlindGuardEmblem({ className, sizes }: { className: string; sizes: string }) {
  return (
    <Image
      src="/bg.png"
      alt=""
      width={1024}
      height={1024}
      sizes={sizes}
      className={`object-contain ${className}`}
    />
  );
}

export function RangeInsignia({ letter, className, sizes, alt = "" }: {
  letter: BlindGuardRange["key"];
  className: string;
  sizes: string;
  alt?: string;
}) {
  return (
    <Image
      src={`/${letter}.png`}
      alt={alt}
      width={1024}
      height={1024}
      sizes={sizes}
      className={`object-contain ${className}`}
    />
  );
}
