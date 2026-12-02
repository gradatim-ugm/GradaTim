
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
  X,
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

type SidebarProps = {
  jumlahPerluKonfirmasi?: number;
  isOpen?: boolean;
  onClose?: () => void;
};

export default function Sidebar({
  jumlahPerluKonfirmasi = 0,
  isOpen = false,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();
  const { logout } = useAuth();

  function handleLogout() {
    onClose?.();
    logout();
  }

  return (
    <>
      {/* MOBILE OVERLAY */}
      {isOpen && (
        <button
          type="button"
          aria-label="Tutup menu navigasi"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      {/* SIDEBAR */}
      <aside
        id="dashboard-sidebar"
        className={`
          fixed inset-y-0 left-0 z-50
          flex h-dvh w-[260px] max-w-[85vw]
          shrink-0 flex-col
          overflow-y-auto
          border-r border-[#E9E0D4]
          bg-[#F4F0E7] px-5 py-6
          shadow-xl
          transition-transform duration-300 ease-in-out

          ${
            isOpen
              ? "visible translate-x-0"
              : "invisible -translate-x-full"
          }

          lg:visible lg:sticky lg:top-3
          lg:z-auto lg:h-[calc(100dvh-24px)]
          lg:w-52 lg:max-w-none
          lg:translate-x-0 lg:self-start
          lg:shadow-none
        `}
      >
        {/* LOGO AND CLOSE BUTTON */}
        <div className="mb-9 flex items-center justify-between gap-3">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center gap-1 text-xl font-bold tracking-tight text-[#506851]"
          >
            <span className="text-2xl">✦</span>
            GradaTim
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup sidebar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#506851] hover:bg-[#E5E8DC] lg:hidden"
          >
            <X size={22} />
          </button>
        </div>

        {/* NAVIGATION */}
        <nav
          aria-label="Navigasi utama"
          className="flex flex-col gap-2"
        >
          {menuItems.map((item) => {
            const Icon = item.icon;

            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

            const badge =
              item.href === "/calendar"
                ? jumlahPerluKonfirmasi
                : 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-3 text-sm transition ${
                  active
                    ? "bg-[#506851] font-medium text-white"
                    : "text-[#64675E] hover:bg-[#EAE7DD]"
                }`}
              >
                <Icon
                  size={18}
                  className="shrink-0"
                />

                <span>{item.label}</span>

                {badge > 0 && (
                  <span
                    aria-label={`${badge} sesi perlu dikonfirmasi`}
                    title={`${badge} sesi perlu dikonfirmasi`}
                    className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C9822B] px-1.5 text-[10px] font-semibold text-white"
                  >
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* LOGOUT */}
        <div className="mt-auto pt-10">
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-lg bg-[#E5E8DC] px-3 py-3 text-sm font-medium text-[#506851] transition hover:bg-[#D9DECD]"
          >
            <LogOut
              size={18}
              className="shrink-0"
            />

            Keluar
          </button>
        </div>
      </aside>
    </>
  );
}
