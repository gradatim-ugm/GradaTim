import type { ComponentProps } from "react";

import { badgeClass, type BadgeTone } from "../ui";
import { cn } from "./cn";

type BadgeProps = ComponentProps<"span"> & { tone?: BadgeTone };

export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return <span className={cn(badgeClass(tone), className)} {...props} />;
}
