import Image from "next/image";

export default function BrandLogo({
  className = "",
}: {
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2 font-bold tracking-tight text-[#506851] ${className}`}
    >
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden">
        <Image
          src="/images/gradatim-logo.png"
          alt=""
          width={144}
          height={144}
          className="h-36 w-36 max-w-none shrink-0 object-contain"
        />
      </span>

      <span>GradaTim</span>
    </span>
  );
}