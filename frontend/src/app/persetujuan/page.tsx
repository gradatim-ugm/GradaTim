"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleCheck, FlaskConical, ShieldCheck, Shuffle, type LucideIcon } from "lucide-react";

import AuthShell, { primaryButtonClass, tujuanAman } from "../../components/AuthShell";
import { errorBoxClass } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { pesanError } from "../../lib/api/queries";
import { TEKS_PERSETUJUAN, type PoinPersetujuan } from "../../lib/teksPersetujuan";

const IKON: Record<PoinPersetujuan["ikon"], LucideIcon> = {
  riset: FlaskConical,
  samaran: ShieldCheck,
  acak: Shuffle,
  konfirmasi: CircleCheck,
};

/**
 * Persetujuan peserta riset, wajib sekali sebelum memakai dashboard (guard di DashboardLayout).
 * Status disimpan di server (user.persetujuan_riset_pada) sebagai bukti persetujuan.
 */
function FormPersetujuan() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tujuan = tujuanAman(searchParams.get("next"));
  const { status, user, keluarManual, errorMessage, retry, setujuiRiset, logout } = useAuth();

  const [centang, setCentang] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const sudahSetuju = Boolean(user?.persetujuan_riset_pada);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(keluarManual ? "/login" : "/login?next=%2Fpersetujuan");
    } else if (status === "authenticated" && sudahSetuju) {
      router.replace(tujuan);
    }
  }, [status, keluarManual, sudahSetuju, router, tujuan]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await setujuiRiset(); // redirect dilakukan efek di atas begitu user sudah setuju
    } catch (err) {
      setError(pesanError(err));
      setSubmitting(false);
    }
  }

  if (status === "error") {
    return (
      <div className="space-y-4 text-center">
        <p className={errorBoxClass}>{errorMessage}</p>
        <button type="button" onClick={retry} className={primaryButtonClass}>
          Coba lagi
        </button>
      </div>
    );
  }
  if (status !== "authenticated" || sudahSetuju) {
    return <p className="text-center text-sm text-[#8B857B]">Memuat...</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <ul className="space-y-4">
        {TEKS_PERSETUJUAN.poin.map((poin) => {
          const Ikon = IKON[poin.ikon];
          return (
            <li key={poin.judul} className="flex gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF2EB] text-[#506851]">
                <Ikon size={16} aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold">{poin.judul}</p>
                <p className="mt-0.5 text-sm text-[#64675E]">{poin.isi}</p>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-[#8B857B]">{TEKS_PERSETUJUAN.penutup}</p>

      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#E5D9C9] bg-white px-4 py-3 text-sm">
        <input
          type="checkbox"
          checked={centang}
          onChange={(event) => setCentang(event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[#506851]"
        />
        {TEKS_PERSETUJUAN.labelCentang}
      </label>

      {error && (
        <p role="alert" className={errorBoxClass}>
          {error}
        </p>
      )}

      <button type="submit" disabled={!centang || submitting} className={primaryButtonClass}>
        {submitting ? "Menyimpan..." : TEKS_PERSETUJUAN.tombolSetuju}
      </button>
      <button
        type="button"
        onClick={logout}
        className="w-full text-center text-sm text-[#8B857B] hover:underline"
      >
        Tidak setuju, keluar
      </button>
    </form>
  );
}

export default function PersetujuanPage() {
  return (
    <AuthShell
      title={TEKS_PERSETUJUAN.judul}
      subtitle={TEKS_PERSETUJUAN.pengantar}
      footer="Persetujuan cukup diberikan sekali."
    >
      <Suspense fallback={<p className="text-center text-sm text-[#8B857B]">Memuat...</p>}>
        <FormPersetujuan />
      </Suspense>
    </AuthShell>
  );
}
