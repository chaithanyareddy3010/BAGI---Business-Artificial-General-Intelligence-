"use client";

import { useSyncExternalStore } from "react";

const KEY = "bagi.workspace";
const EVENT = "bagi-workspace";
const VALID = /^[A-Za-z0-9_-]{24,80}$/;

function newKey() {
  const a = new Uint8Array(24);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"[b % 64]).join("");
}

function read(): string {
  const fromUrl = new URLSearchParams(location.hash.slice(1)).get("ws");
  if (fromUrl && VALID.test(fromUrl)) {
    localStorage.setItem(KEY, fromUrl);
    history.replaceState(null, "", location.pathname);
  }
  let k = localStorage.getItem(KEY);
  if (!k || !VALID.test(k)) {
    k = newKey();
    localStorage.setItem(KEY, k);
  }
  return k;
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** The browser's private workspace key (no sign-up). A "#ws=<key>" link opens the same workspace on another device. */
export function useWorkspaceKey(): [string | null, (k: string) => void] {
  const key = useSyncExternalStore(subscribe, read, () => null);
  const set = (k: string) => {
    if (!VALID.test(k)) return;
    localStorage.setItem(KEY, k);
    window.dispatchEvent(new Event(EVENT));
  };
  return [key, set];
}
