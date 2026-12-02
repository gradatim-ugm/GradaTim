import type { ReactNode } from "react";
import Image from "next/image";
import BrandLogo from "./BrandLogo";

export { inputClass, labelClass } from "./ui";
import { primaryButtonClass as tombolUtama } from "./ui";

export const primaryButtonClass = `w-full ${tombolUtama}`;

function BrandIllustration() {
  return (
    <Image
      src="/images/gradatim-illustration.png"
      alt="Ilustrasi kalender dan anak tangga GradaTim"
      width={480}
      height={320}
      priority
      className="h-auto w-full max-w-[300px] object-contain"
    />
  );
}

export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#E9E6DF] p-3 text-[#30312B] sm:p-5">
      <div className="mx-auto grid min-h-[calc(100vh-24px)] max-w-[1600px] overflow-hidden rounded-2xl bg-[#FBF7EF] shadow-sm sm:min-h-[calc(100vh-40px)] lg:grid-cols-[53%_47%]">

        {/* LEFT SIDE - BRANDING */}
        <section className="hidden flex-col justify-center bg-gradient-to-br from-[#E6E9D9] to-[#F5EEE1] px-12 py-16 lg:flex xl:px-20">
          <div className="max-w-xl">

            <BrandLogo className="text-2xl" />

            <div className="mt-10">
              <BrandIllustration />
            </div>

            <h2 className="mt-10 text-5xl font-medium leading-[1.2] tracking-tight xl:text-6xl">
              Rencanakan
              <span className="block">
                Masa Depanmu
              </span>
            </h2>

            <p className="mt-7 max-w-md text-sm leading-relaxed text-[#827D73]">
              Kelola jadwal, tugas, dan target belajar
              dengan lebih terarah dan terukur.
            </p>

          </div>
        </section>

        {/* RIGHT SIDE - AUTH FORM */}
        <section className="flex items-center justify-center px-5 py-10 sm:px-10 lg:px-12">

          <div className="w-full max-w-md rounded-2xl border border-[#E5D9C9] bg-[#FFFCF7] p-6 sm:p-9">

            {/* MOBILE BRAND */}
            <div className="mb-7 lg:hidden">
              <BrandLogo className="text-xl" />
            </div>

            <h1 className="text-2xl font-medium tracking-tight sm:text-3xl">
              {title}
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-[#8B857B]">
              {subtitle}
            </p>

            <div className="mt-7">
              {children}
            </div>

            <div className="mt-6 text-center text-sm text-[#8B857B]">
              {footer}
            </div>

          </div>
        </section>

      </div>
    </main>
  );
}

/** Redirect hanya menuju path internal yang aman. */
export function tujuanAman(next: string | null): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/\\")
  ) {
    return "/";
  }

  if (
    ["/login", "/register", "/persetujuan"].some(
      (jalur) => next.startsWith(jalur)
    )
  ) {
    return "/";
  }

  return next;
}