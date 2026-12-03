import { cn } from "./dasar/cn";

/** Ikon "anak tangga" GradaTim (versi vektor dari public/images/gradatim-logo.png). */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("h-8 w-8 shrink-0", className)}>
      <rect x="2" y="17" width="9" height="12" rx="2.5" className="fill-primary" />
      <rect x="11.5" y="10" width="9" height="19" rx="2.5" className="fill-primary/45" />
      <rect x="21" y="3" width="9" height="26" rx="2.5" className="fill-primary" />
    </svg>
  );
}

export default function BrandLogo({
  className = "",
}: {
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-bold tracking-tight text-ink", className)}>
      <BrandMark />
      <span>GradaTim</span>
    </span>
  );
}
