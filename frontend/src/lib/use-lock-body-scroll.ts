"use client";

import { useEffect } from "react";

let lockCount = 0;
let savedY = 0;

function lock() {
  lockCount += 1;
  if (lockCount !== 1) return;
  savedY = window.scrollY;
  document.documentElement.classList.add("scroll-locked");
  document.body.style.top = `-${savedY}px`;
}

function unlock() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount !== 0) return;
  document.documentElement.classList.remove("scroll-locked");
  document.body.style.top = "";
  window.scrollTo(0, savedY);
}

/** Prevents background page/sidebar scroll while a dialog or drawer is open. */
export function useLockBodyScroll(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    lock();
    return unlock;
  }, [locked]);
}
