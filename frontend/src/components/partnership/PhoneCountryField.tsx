"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { IconChevron } from "@/components/icons";
import { cn } from "@/lib/cn";
import {
  PHONE_COUNTRIES,
  flagEmoji,
  normalizeNationalNumber,
  phoneCountryByIso,
} from "@/lib/phone-countries";

type PhoneCountryFieldProps = {
  countryIso: string;
  nationalNumber: string;
  onCountryChange: (iso: string) => void;
  onNationalChange: (national: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
};

export function PhoneCountryField({
  countryIso,
  nationalNumber,
  onCountryChange,
  onNationalChange,
  invalid,
  disabled,
  className,
  inputClassName,
}: PhoneCountryFieldProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const country = phoneCountryByIso(countryIso);

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PHONE_COUNTRIES;
    return PHONE_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.iso.toLowerCase().includes(q) ||
        c.dial.includes(q.replace(/^\+/, "")),
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    function onDoc(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn("flex gap-2", className)}>
      <div className="relative shrink-0">
        <button
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={`Country code ${country.name} +${country.dial}`}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "flex h-12 min-h-12 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[15px] shadow-sm",
            "hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15",
            invalid && "border-danger",
            disabled && "opacity-60",
          )}
        >
          <span aria-hidden className="text-base leading-none">
            {flagEmoji(country.iso)}
          </span>
          <span className="font-semibold tabular-nums text-ink">+{country.dial}</span>
          <IconChevron size={14} className={cn("text-muted transition-transform", open && "rotate-180")} />
        </button>

        {open ? (
          <div
            id={listId}
            role="listbox"
            className="absolute left-0 z-40 mt-1 w-[min(20rem,calc(100vw-2.5rem))] overflow-hidden rounded-xl border border-line bg-white shadow-[var(--shadow-md)]"
          >
            <div className="border-b border-line p-2">
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search country"
                className="h-9 w-full rounded-lg border border-line bg-canvas px-3 text-sm outline-none focus:border-primary"
              />
            </div>
            <ul className="max-h-56 overflow-auto py-1">
              {options.length === 0 ? (
                <li className="px-3 py-2 text-sm text-muted">No matches</li>
              ) : (
                options.map((option) => {
                  const selected = option.iso === country.iso;
                  return (
                    <li key={option.iso} role="option" aria-selected={selected}>
                      <button
                        type="button"
                        className={cn(
                          "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm",
                          selected ? "bg-primary-soft text-primary" : "text-ink hover:bg-canvas",
                        )}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          onCountryChange(option.iso);
                          onNationalChange(normalizeNationalNumber(nationalNumber, option));
                          setOpen(false);
                          setQuery("");
                        }}
                      >
                        <span aria-hidden className="text-base leading-none">
                          {flagEmoji(option.iso)}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium">{option.name}</span>
                        <span className="shrink-0 tabular-nums text-muted">+{option.dial}</span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        ) : null}
      </div>

      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        disabled={disabled}
        value={nationalNumber}
        placeholder={country.example}
        aria-invalid={invalid || undefined}
        aria-label="Phone number"
        maxLength={country.lengths[1] + 4}
        onChange={(e) => onNationalChange(normalizeNationalNumber(e.target.value, country))}
        className={cn(
          "field-input h-12 min-h-12 min-w-0 flex-1 rounded-xl border-line bg-white px-4 text-[15px] shadow-sm",
          "placeholder:text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15",
          invalid && "border-danger",
          inputClassName,
        )}
      />
    </div>
  );
}
