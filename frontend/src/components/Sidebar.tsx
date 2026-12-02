
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  ListTodo,
  CalendarDays,
  Smile,
  ChartNoAxesColumn,
  Settings,
  LogOut,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";

const menuItems = [
  { label: "Beranda", href: "/", icon: House },
  { label: "Tugas", href: "/tasks", icon: ListTodo },
  { label: "Kalender", href: "/calendar", icon: CalendarDays },
  { label: "Mood", href: "/mood", icon: Smile },
  { label: "Analitik", href: "/analytics", icon: ChartNoAxesColumn },
  { label: "Pengaturan", href: "/settings", icon: Settings },
];

/** `jumlahPerluKonfirmasi` ditampilkan sebagai badge di menu Kalender (tempat konfirmasi sesi). */
export default function Sidebar({ jumlahPerluKonfirmasi = 0 }: { jumlahPerluKonfirmasi?: number }) {
  const pathname = usePathname();
  // Redirect ke /login dilakukan DashboardLayout begitu status menjadi unauthenticated.
  const { logout } = useAuth();

  return (
    <aside className="flex w-44 shrink-0 flex-col border-r border-[#E9E0D4] bg-[#F4F0E7] px-4 py-6 md:min-h-screen">
      <Link
        href="/"
        className="mb-10 flex items-center gap-1 text-xl font-bold tracking-tight text-[#506851]"
      >
        <span className="text-2xl">✦</span>
        GradaTim
      </Link>

      <nav className="flex flex-col gap-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          const badge = item.href === "/calendar" ? jumlahPerluKonfirmasi : 0;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-3 text-xs transition ${
                active
                  ? "bg-[#506851] font-medium text-white"
                  : "text-[#64675E] hover:bg-[#EAE7DD]"
              }`}
            >
              <Icon size={15} />
              {item.label}
              {badge > 0 && (
                <span
                  aria-label={`${badge} sesi perlu dikonfirmasi`}
                  title={`${badge} sesi perlu dikonfirmasi`}
                  className="ml-auto flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C9822B] px-1 text-[10px] font-semibold text-white"
                >
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto pt-10">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2 rounded-lg bg-[#E5E8DC] px-3 py-2.5 text-xs text-[#506851] hover:bg-[#D9DECD]"
        >
          <LogOut size={15} />
          Keluar
        </button>
      </div>
    </aside>
  );
}
