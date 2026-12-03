"use client";

import { useAuth } from "../context/AuthContext";

/** Inisial nama user. Hanya penanda identitas, bukan tombol. */
export default function UserAvatar() {
  const { user } = useAuth();
  const inisial =
    user?.nama
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((kata) => kata.charAt(0).toUpperCase())
      .join("") || "?";

  return (
    <div
      title={user ? `${user.nama} (${user.email})` : undefined}
      className="flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary"
    >
      {inisial}
    </div>
  );
}
