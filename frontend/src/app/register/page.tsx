
"use client";

import {
  useEffect,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";

import AuthShell, {
  inputClass,
  labelClass,
  primaryButtonClass,
} from "../../components/AuthShell";

import { useAuth } from "../../context/AuthContext";
import { ApiError } from "../../lib/api/client";
import { pesanError } from "../../lib/api/queries";

const PASSWORD_MIN = 8;
const PASSWORD_MAKS_BYTE = 72;

function validasiPassword(
  password: string
): string {
  if (password.length < PASSWORD_MIN) {
    return `Password minimal ${PASSWORD_MIN} karakter`;
  }

  if (
    new TextEncoder().encode(password).length >
    PASSWORD_MAKS_BYTE
  ) {
    return `Password maksimal ${PASSWORD_MAKS_BYTE} byte`;
  }

  return "";
}

export default function RegisterPage() {
  const router = useRouter();

  const {
    status,
    register,
    errorMessage,
    retry,
  } = useAuth();

  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [error, setError] = useState("");

  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string>
  >({});

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/persetujuan");
    }
  }, [status, router]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting) return;

    setError("");
    setFieldErrors({});

    if (!nama.trim() || !email.trim()) {
      setError("Nama dan email wajib diisi.");
      return;
    }

    const errorPassword = validasiPassword(password);

    if (errorPassword) {
      setFieldErrors({
        password: errorPassword,
      });
      return;
    }

    if (password !== confirmPassword) {
      setFieldErrors({
        confirmPassword:
          "Konfirmasi password tidak sesuai.",
      });
      return;
    }

    setSubmitting(true);

    try {
      await register({
        nama: nama.trim(),
        email: email.trim(),
        password,
      });
    } catch (err) {
      if (
        err instanceof ApiError &&
        Object.keys(err.fieldErrors).length > 0
      ) {
        setFieldErrors(err.fieldErrors);
      } else {
        setError(pesanError(err));
      }
    } finally {
      setSubmitting(false);
    }
  }

  const loading =
    submitting || status === "loading";

  return (
    <AuthShell
      title="Buat Akun"
      subtitle="Mulai perjalanan produktifmu dan wujudkan target bersama GradaTim."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#506851] hover:underline"
          >
            Masuk di sini
          </Link>
        </>
      }
    >
      <form
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {/* NAMA */}
        <div>
          <label
            htmlFor="nama"
            className={labelClass}
          >
            Nama Lengkap
          </label>

          <input
            id="nama"
            autoComplete="name"
            placeholder="Masukkan nama lengkap"
            required
            maxLength={100}
            value={nama}
            onChange={(event) =>
              setNama(event.target.value)
            }
            className={inputClass}
          />

          {fieldErrors.nama && (
            <p className="mt-1 text-xs text-[#8A3B2E]">
              {fieldErrors.nama}
            </p>
          )}
        </div>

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

          {fieldErrors.email && (
            <p className="mt-1 text-xs text-[#8A3B2E]">
              {fieldErrors.email}
            </p>
          )}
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
              autoComplete="new-password"
              placeholder="Buat password"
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

          <p
            className={`mt-1 text-xs ${
              fieldErrors.password
                ? "text-[#8A3B2E]"
                : "text-[#8B857B]"
            }`}
          >
            {fieldErrors.password ||
              `Minimal ${PASSWORD_MIN} karakter.`}
          </p>
        </div>

        {/* CONFIRM PASSWORD */}
        <div>
          <label
            htmlFor="confirmPassword"
            className={labelClass}
          >
            Konfirmasi Password
          </label>

          <div className="relative">
            <input
              id="confirmPassword"
              type={
                showConfirmPassword
                  ? "text"
                  : "password"
              }
              autoComplete="new-password"
              placeholder="Masukkan ulang password"
              required
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.target.value)
              }
              className={`${inputClass} pr-12`}
            />

            <button
              type="button"
              onClick={() =>
                setShowConfirmPassword(
                  (previous) => !previous
                )
              }
              aria-label={
                showConfirmPassword
                  ? "Sembunyikan konfirmasi password"
                  : "Tampilkan konfirmasi password"
              }
              className="absolute inset-y-0 right-0 flex items-center px-4 text-[#8B857B] hover:text-[#506851]"
            >
              {showConfirmPassword ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>
          </div>

          {fieldErrors.confirmPassword && (
            <p className="mt-1 text-xs text-[#8A3B2E]">
              {fieldErrors.confirmPassword}
            </p>
          )}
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

        <div className="border-t border-[#E5D9C9]" />

        {/* REGISTER BUTTON */}
        <button
          type="submit"
          disabled={
            loading ||
            !nama.trim() ||
            !email.trim() ||
            !password ||
            !confirmPassword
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
              : "Daftar"}
          </span>
        </button>
      </form>
    </AuthShell>
  );
}
