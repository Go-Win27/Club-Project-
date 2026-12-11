"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cookieNoticeStorageKey } from "@/lib/legal";
import { sitePaths } from "@/lib/site";

export function CookieNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(cookieNoticeStorageKey) === "1") return;
      setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  function acknowledge() {
    try {
      window.localStorage.setItem(cookieNoticeStorageKey, "1");
    } catch {
      // Ignore storage failures — still dismiss for this session.
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie and storage notice"
      className="fixed inset-x-0 z-[90] px-3 sm:px-4 bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-[var(--shadow-lg)] sm:flex-row sm:items-center sm:gap-4 sm:p-4">
        <p className="flex-1 text-[12px] leading-relaxed text-muted sm:text-[13px]">
          We use essential cookies and browser storage to keep you signed in and run Campus securely.
          See our{" "}
          <Link href={sitePaths.cookies} className="font-semibold text-primary hover:underline">
            Cookie Policy
          </Link>{" "}
          and{" "}
          <Link href={sitePaths.privacy} className="font-semibold text-primary hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
        <button type="button" onClick={acknowledge} className="btn-primary shrink-0 sm:min-w-[7.5rem]">
          Got it
        </button>
      </div>
    </div>
  );
}
