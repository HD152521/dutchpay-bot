"use client";

import { useSyncExternalStore } from "react";

export type Route =
  | { name: "loading" }
  | { name: "list" }
  | { name: "edit"; id: string }
  | { name: "result"; id: string }
  | { name: "import"; payload: string };

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  window.addEventListener("popstate", cb);
  return () => {
    window.removeEventListener("hashchange", cb);
    window.removeEventListener("popstate", cb);
  };
}

export function parseHash(hash: string | null): Route {
  if (hash === null) return { name: "loading" };
  if (hash.startsWith("#d=")) return { name: "import", payload: hash.slice(3) };
  const m = hash.match(/^#\/s\/([\w-]+)(\/result)?$/);
  if (m) return m[2] ? { name: "result", id: m[1] } : { name: "edit", id: m[1] };
  return { name: "list" };
}

export function useHash(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => null,
  );
}

function currentIndex(): number {
  const state: unknown = window.history.state;
  if (state && typeof state === "object" && "nbIdx" in state) {
    const idx = (state as { nbIdx: unknown }).nbIdx;
    if (typeof idx === "number") return idx;
  }
  return 0;
}

export function navigate(path: string, replace = false) {
  const url = `${window.location.pathname}${window.location.search}${path ? `#${path}` : ""}`;
  const idx = currentIndex();
  if (replace) {
    window.history.replaceState({ nbIdx: idx }, "", url);
  } else {
    window.history.pushState({ nbIdx: idx + 1 }, "", url);
  }
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/** 앱 안에서 이동해 온 경우 브라우저 뒤로 가기, 아니면 지정 경로로 교체 */
export function goBack(fallback: string) {
  if (currentIndex() > 0) {
    window.history.back();
  } else {
    navigate(fallback, true);
  }
}

export function routes() {
  return {
    list: "",
    edit: (id: string) => `/s/${id}`,
    result: (id: string) => `/s/${id}/result`,
  };
}
