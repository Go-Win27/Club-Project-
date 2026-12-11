import { cn } from "@/lib/cn";
import { resolveMediaUrl } from "@/lib/media";

export function Avatar({
  src,
  name,
  size = "md",
  className,
}: {
  src?: string | null;
  name?: string | null;
  size?: "sm" | "md" | "lg" | "card" | "xl";
  className?: string;
}) {
  const sizes = {
    sm: "h-8 w-8 text-[11px]",
    md: "h-10 w-10 text-xs",
    lg: "h-12 w-12 text-sm",
    card: "h-16 w-16 text-lg",
    xl: "h-24 w-24 text-2xl",
  };

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-soft font-extrabold text-primary ring-1 ring-line/70",
        sizes[size],
        className,
      )}
    >
      {src ? (
        <img src={resolveMediaUrl(src) ?? src} alt="" className="h-full w-full object-cover" />
      ) : (
        (name?.[0] ?? "•").toUpperCase()
      )}
    </div>
  );
}
