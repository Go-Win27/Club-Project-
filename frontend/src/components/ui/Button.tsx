import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "on-dark";
type Size = "sm" | "md" | "lg";

const cssVariants: Record<"primary" | "secondary" | "on-dark", string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  "on-dark": "btn-on-dark",
};

const cssSizes: Record<Size, string> = {
  sm: "btn-primary-sm",
  md: "",
  lg: "btn-primary-lg",
};

const painted: Record<"ghost" | "danger", string> = {
  ghost:
    "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full font-semibold text-muted transition-colors hover:bg-canvas hover:text-ink disabled:cursor-not-allowed disabled:opacity-55",
  danger:
    "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white font-semibold text-danger transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-55",
};

const paintedSizes: Record<Size, string> = {
  sm: "h-8 min-h-8 min-w-[5.75rem] px-4 text-[13px]",
  md: "h-9 min-h-9 min-w-[6.75rem] px-5 text-sm",
  lg: "h-10 min-h-10 min-w-[7.5rem] px-6 text-[15px]",
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  href?: string;
  /** Shows spinner and disables the control while an action is in flight. */
  loading?: boolean;
  children: ReactNode;
};

function ButtonSpinner() {
  return (
    <span
      aria-hidden
      className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}

export function Button({
  variant = "primary",
  size = "md",
  href,
  className,
  children,
  type = "button",
  loading = false,
  disabled,
  ...props
}: Props) {
  const isCss = variant === "primary" || variant === "secondary" || variant === "on-dark";
  const classes = isCss
    ? cn(cssVariants[variant], cssSizes[size], className)
    : cn(painted[variant], paintedSizes[size], className);

  if (href) {
    const external =
      href.startsWith("http") || /^[a-z][a-z0-9+.-]*:/i.test(href);
    if (external) {
      const newTab = href.startsWith("http");
      return (
        <a
          href={href}
          className={classes}
          {...(newTab ? { target: "_blank", rel: "noreferrer" } : {})}
        >
          {children}
        </a>
      );
    }
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <ButtonSpinner /> : null}
      {children}
    </button>
  );
}
