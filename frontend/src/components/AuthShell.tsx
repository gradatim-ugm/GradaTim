
import type { ReactNode } from "react";

export { inputClass, labelClass } from "./ui";
import { primaryButtonClass as tombolUtama } from "./ui";

export const primaryButtonClass = `w-full ${tombolUtama}`;

function BrandIllustration() {
  return (
    <svg
      viewBox="0 0 240 120"
      className="h-28 w-56"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="book" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#777970" />
          <stop offset="100%" stopColor="#30312B" />
        </linearGradient>

        <linearGradient id="leaf" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#456735" />
          <stop offset="100%" stopColor="#A4B96E" />
        </linearGradient>

        <pattern
          id="book-pattern"
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 2 L4 0 M2 8 L8 2 M0 6 L3 4"
            stroke="#D6D6CC"
            strokeWidth="0.8"
            opacity="0.65"
          />
        </pattern>
      </defs>

      <g transform="translate(18 15) rotate(-6 35 45)">
        <rect
          x="0"
          y="0"
          width="66"
          height="88"
          rx="3"
          fill="#252722"
        />

        <rect
          x="7"
          y="3"
          width="57"
          height="82"
          rx="2"
          fill="url(#book)"
        />

        <rect
          x="10"
          y="6"
          width="51"
          height="76"
          fill="url(#book-pattern)"
        />

        <rect
          x="17"
          y="27"
          width="37"
          height="21"
          rx="2"
          fill="#F8F4E9"
        />

        <text
          x="35"
          y="40"
          textAnchor="middle"
          fontSize="10"
          fill="#30312B"
        >
          Notes
        </text>
      </g>

      <g transform="translate(112 7)">
        <path
          d="M25 85 Q-4 42 68 10 Q70 60 25 85"
          fill="url(#leaf)"
        />

        <path
          d="M25 85 Q70 112 100 53 Q55 47 25 85"
          fill="url(#leaf)"
        />

        <path
          d="M25 85 Q43 43 68 10"
          fill="none"
          stroke="#C5D49B"
          strokeWidth="2"
        />

        <path
          d="M25 85 Q65 75 100 53"
          fill="none"
          stroke="#C5D49B"
          strokeWidth="2"
        />
      </g>
    </svg>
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

            <div className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[#506851]">
              <span aria-hidden="true">{"\u2726"}</span>
              GradaTim
            </div>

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
            <div className="mb-7 flex items-center gap-2 text-xl font-bold tracking-tight text-[#506851] lg:hidden">
              <span aria-hidden="true">{"\u2726"}</span>
              GradaTim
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
