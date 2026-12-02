
"use client";

import {
  Suspense,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";
import {
  useRouter,
  useSearchParams,
} from "next/navigation";

import {
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";

import AuthShell, {
  inputClass,
  labelClass,
  primaryButtonClass,
  tujuanAman,
} from "../../components/AuthShell";

import { useAuth } from "../../context/AuthContext";
import { pesanError } from "../../lib/api/queries";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const tujuan = tujuanAman(
    searchParams.get("next")
  );

  const {
    status,
    login,
    errorMessage,
    retry,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(tujuan);
    }
  }, [status, router, tujuan]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting) return;

    setError("");

    if (!email.trim() || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }

    setSubmitting(true);

    try {
      await login({
        email: email.trim(),
        password,
      });
    } catch (err) {
      setError(pesanError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const loading =
    submitting || status === "loading";

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      {/* EMAIL */}
      <div>
        <label
          htmlFor="email"
          className={labelClass}
        >
          Email
        </label>

        <input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="nama@email.com"
          required
          value={email}
          onChange={(event) =>
            setEmail(event.target.value)
          }
          className={inputClass}
        />
      </div>

      {/* PASSWORD */}
      <div>
        <label
          htmlFor="password"
          className={labelClass}
        >
          Password
        </label>

        <div className="relative">
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Masukkan password"
            required
            value={password}
            onChange={(event) =>
              setPassword(event.target.value)
            }
            className={`${inputClass} pr-12`}
          />

          <button
            type="button"
            onClick={() =>
              setShowPassword((previous) => !previous)
            }
            aria-label={
              showPassword
                ? "Sembunyikan password"
                : "Tampilkan password"
            }
            className="absolute inset-y-0 right-0 flex items-center px-4 text-[#8B857B] hover:text-[#506851]"
          >
            {showPassword ? (
              <EyeOff size={18} />
            ) : (
              <Eye size={18} />
            )}
          </button>
        </div>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-[#F8E1DA] px-4 py-3 text-sm text-[#8A3B2E]"
        >
          {error}
        </p>
      )}

      {status === "error" && (
        <div
          role="alert"
          className="rounded-lg bg-[#F8E1DA] px-4 py-3 text-sm text-[#8A3B2E]"
        >
          <p>
            {errorMessage ||
              "Gagal memeriksa sesi akun."}
          </p>

          <button
            type="button"
            onClick={retry}
            className="mt-2 font-semibold underline"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* DIVIDER */}
      <div className="border-t border-[#E5D9C9]" />

      {/* LOGIN BUTTON */}
      <button
        type="submit"
        disabled={
          loading ||
          !email.trim() ||
          !password
        }
        className={primaryButtonClass}
      >
        <span className="flex items-center justify-center gap-2">
          {loading && (
            <Loader2
              size={17}
              className="animate-spin"
              aria-hidden="true"
            />
          )}

          {loading
            ? "Memproses..."
            : "Masuk"}
        </span>
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      title="Masuk ke Akun"
      subtitle="Lanjutkan perjalanan produktif bersama GradaTim."
      footer={
        <>
          Belum punya akun?{" "}
          <Link
            href="/register"
            className="font-semibold text-[#506851] hover:underline"
          >
            Daftar di sini
          </Link>
        </>
      }
    >
      <Suspense
        fallback={
          <div className="flex items-center justify-center gap-2 py-5 text-sm text-[#8B857B]">
            <Loader2
              size={17}
              className="animate-spin"
            />
            Memuat...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
