"use client";

import { useSyncExternalStore } from "react";

/**
 * Render-এর সময় `Date.now()` কল করলে React Compiler-এর purity rule ভাঙে
 * (একই props-এ ভিন্ন ফল দিতে পারে)। তাই সময়কে একটি external store হিসেবে
 * প্রকাশ করা হয়: subscribe করলে নির্দিষ্ট interval-এ snapshot বদলায় এবং
 * getSnapshot একই মান ক্যাশ করে, যাতে infinite re-render না হয়।
 */
let cachedNow = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    cachedNow = Date.now();
    timer = setInterval(() => {
      cachedNow = Date.now();
      for (const notify of listeners) notify();
    }, 60_000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function getSnapshot(): number {
  return cachedNow;
}

function getServerSnapshot(): number {
  return cachedNow;
}

/** বর্তমান epoch ms — প্রতি মিনিটে হালনাগাদ হয়, render-এ impure কল ছাড়াই। */
export function useNow(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
