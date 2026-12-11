import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Padding = "none" | "sm" | "md" | "lg";

const paddings: Record<Padding, string> = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

export function Card({
  className,
  children,
  padding = "md",
  hover = false,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  padding?: Padding;
  hover?: boolean;
}) {
  return (
    <div
      className={cn("surface-panel overflow-hidden", paddings[padding], hover && "card-hover", className)}
      {...props}
    >
      {children}
    </div>
  );
}
