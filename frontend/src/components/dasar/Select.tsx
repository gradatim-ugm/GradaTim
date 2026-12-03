"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { cn } from "./cn";

export type SelectOption<T extends string> = { value: T; label: string };

type SelectProps<T extends string> = {
  options: SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Label aksesibel (dibaca screen reader). */
  label: string;
  className?: string;
};

/** Dropdown kustom pengganti <select> bawaan, gayanya sama dengan input lain. */
export function Select<T extends string>({ options, value, onChange, label, className }: SelectProps<T>) {
  const [buka, setBuka] = useState(false);
  const [sorot, setSorot] = useState(0);
  const akar = useRef<HTMLDivElement>(null);
  const listId = useId();
  const terpilih = options.find((o) => o.value === value);

  useEffect(() => {
    if (!buka) return;
    function klikLuar(e: MouseEvent) {
      if (!akar.current?.contains(e.target as Node)) setBuka(false);
    }
    document.addEventListener("mousedown", klikLuar);
    return () => document.removeEventListener("mousedown", klikLuar);
  }, [buka]);

  function bukaDaftar() {
    setSorot(Math.max(0, options.findIndex((o) => o.value === value)));
    setBuka(true);
  }

  function pilih(v: T) {
    onChange(v);
    setBuka(false);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!buka) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        bukaDaftar();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setBuka(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSorot((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSorot((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const opsi = options[sorot];
      if (opsi) pilih(opsi.value);
    } else if (e.key === "Tab") {
      setBuka(false);
    }
  }

  return (
    <div ref={akar} className={cn("relative", className)}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={buka}
        aria-controls={listId}
        onClick={() => (buka ? setBuka(false) : bukaDaftar())}
        onKeyDown={onKeyDown}
        className={cn(
          "flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-ink transition",
          "hover:border-subtle focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15",
        )}
      >
        <span className="truncate">{terpilih?.label ?? "Pilih"}</span>
        <ChevronDown size={16} className={cn("shrink-0 text-muted transition", buka && "rotate-180")} />
      </button>

      {buka && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 z-40 mt-1 max-h-64 w-full min-w-max overflow-auto rounded-lg border border-line bg-surface p-1 shadow-lg"
        >
          {options.map((opsi, i) => {
            const dipilih = opsi.value === value;
            return (
              <li
                key={opsi.value}
                role="option"
                aria-selected={dipilih}
                onMouseEnter={() => setSorot(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pilih(opsi.value);
                }}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm",
                  i === sorot ? "bg-sunken" : "",
                  dipilih ? "font-semibold text-primary" : "text-ink",
                )}
              >
                {opsi.label}
                {dipilih && <Check size={15} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
