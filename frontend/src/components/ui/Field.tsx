"use client";

import { forwardRef, useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { IconChevron, IconSearch } from "@/components/icons";
import { cn } from "@/lib/cn";

export function FieldMark({ required }: { required: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-[18px] items-center rounded-full px-1.5 text-[10px] font-bold uppercase tracking-[0.04em]",
        required ? "bg-primary-soft text-primary" : "bg-canvas text-muted",
      )}
    >
      {required ? "Required" : "Optional"}
    </span>
  );
}

export function Field({
  label,
  hint,
  error,
  required,
  children,
}: {
  label?: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      {label ? (
        <span className="field-label">
          <span className="inline-flex flex-wrap items-center gap-1.5">
            {label}
            {required != null ? <FieldMark required={required} /> : null}
          </span>
        </span>
      ) : null}
      {children}
      {hint ? <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{hint}</p> : null}
      {error ? <p className="mt-1.5 text-[13px] font-semibold text-danger">{error}</p> : null}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn("field-input", className)} {...props} />;
  },
);

export function SearchInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={cn("relative", className)}>
      <span className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex w-10 items-center justify-center text-muted">
        <IconSearch size={16} />
      </span>
      <input className="field-input field-input-with-icon" {...props} />
    </div>
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn("field-input min-h-32", className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn("field-input", className)} {...props}>
      {children}
    </select>
  );
}

export function ChoiceSelect({
  value,
  onChange,
  options,
  placeholder = "Select…",
  required,
  disabled,
  name,
  invalid,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  name?: string;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    function onDoc(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        className="field-input flex items-center justify-between gap-2 pr-3 text-left"
      >
        <span className={cn("min-w-0 truncate", value ? "text-ink" : "text-muted")}>{value || placeholder}</span>
        <IconChevron size={16} className={cn("shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>
      <select
        name={name}
        required={required}
        disabled={disabled}
        value={value}
        tabIndex={-1}
        aria-hidden
        aria-invalid={invalid || undefined}
        className="pointer-events-none absolute h-0 w-0 opacity-0"
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-48 w-full overflow-auto rounded-[10px] border border-line bg-white py-1 shadow-[var(--shadow-md)]"
        >
          <li role="option" aria-selected={!value}>
            <button
              type="button"
              className={cn(
                "flex min-h-9 w-full items-center px-3 text-left text-[13px] font-medium",
                !value ? "bg-primary-soft text-primary" : "text-muted hover:bg-canvas",
              )}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              {placeholder}
            </button>
          </li>
          {options.map((option) => {
            const selected = option === value;
            return (
              <li key={option} role="option" aria-selected={selected}>
                <button
                  type="button"
                  className={cn(
                    "flex min-h-9 w-full items-center px-3 text-left text-[13px] font-medium",
                    selected ? "bg-primary-soft text-primary" : "text-ink hover:bg-canvas",
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onChange(option);
                    setOpen(false);
                  }}
                >
                  {option}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export function CheckRow({
  checked,
  onChange,
  children,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "flex items-start gap-2.5 text-sm font-semibold text-ink",
        disabled ? "cursor-default opacity-70" : "cursor-pointer",
        className,
      )}
    >
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 rounded accent-primary"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="leading-snug">{children}</span>
    </label>
  );
}
