"use client";

import { cn } from "./cn";

export type TabItem<T extends string> = { value: T; label: string; count?: number };

type TabsProps<T extends string> = {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
};

/** Segmented control. Satu gaya tab untuk seluruh aplikasi. */
export function Tabs<T extends string>({ items, value, onChange, label, className }: TabsProps<T>) {
  return (
    <div role="tablist" aria-label={label} className={cn("inline-flex gap-1 rounded-lg bg-sunken p-1", className)}>
      {items.map((item) => {
        const aktif = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={aktif}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex min-h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium transition",
              aktif ? "bg-surface text-primary shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 text-xs font-semibold",
                  aktif ? "bg-primary-soft text-primary" : "bg-line/60 text-muted",
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
