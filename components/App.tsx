"use client";

import { useEffect } from "react";
import { navigate, parseHash, routes, useHash } from "@/lib/router";
import { decodeSession, fingerprint } from "@/lib/share";
import { onStoreError, store, useAppData } from "@/lib/store";
import { ResultView } from "./ResultView";
import { SessionEditor } from "./SessionEditor";
import { SessionList } from "./SessionList";
import { buttonClass } from "./ui/Button";
import { ToastProvider, useToast } from "./ui/Toast";

export function App() {
  return (
    <ToastProvider>
      <Router />
    </ToastProvider>
  );
}

function Router() {
  const hash = useHash();
  const data = useAppData();
  const toast = useToast();
  const route = parseHash(hash);

  useEffect(() => onStoreError((message) => toast({ message, tone: "error" })), [toast]);

  // 서비스 워커: 한 번 열어 두면 오프라인에서도 동작
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        const urls = performance
          .getEntriesByType("resource")
          .map((entry) => entry.name)
          .filter((name) => name.includes("/_next/static/"));
        registration.active?.postMessage({ type: "precache", urls });
      })
      .catch(() => {
        /* 등록 실패해도 앱 사용에는 지장 없음 */
      });
  }, []);

  // 화면 전환 시 맨 위로
  useEffect(() => {
    if (hash !== null) window.scrollTo({ top: 0 });
  }, [hash]);

  // 공유 링크(#d=...)로 들어온 경우 새 정산으로 가져오기
  useEffect(() => {
    if (hash === null || !hash.startsWith("#d=") || data === null) return;
    if (window.location.hash !== hash) return; // 이미 처리됨
    const payload = hash.slice(3);
    const existing = store.findByImportKey(fingerprint(payload));
    if (existing) {
      navigate(routes().result(existing.id), true);
      toast({ message: "이미 불러온 정산이라 그대로 열었어요" });
      return;
    }
    const session = decodeSession(payload);
    if (!session) {
      navigate(routes().list, true);
      toast({
        message: "공유 링크를 읽을 수 없어요. 링크가 끝까지 복사됐는지 확인해주세요.",
        tone: "error",
      });
      return;
    }
    store.add(session);
    navigate(routes().result(session.id), true);
    toast({ message: `‘${session.title}’ 정산을 불러왔어요`, tone: "success" });
  }, [hash, data, toast]);

  if (data === null || route.name === "loading" || route.name === "import") {
    return <LoadingScreen />;
  }

  if (route.name === "list") {
    return <SessionList sessions={data.sessions} storageAvailable={data.storageAvailable} />;
  }

  const session = data.sessions.find((s) => s.id === route.id);
  if (!session) return <NotFound />;
  if (route.name === "result") return <ResultView key={session.id} session={session} />;
  return <SessionEditor key={session.id} session={session} />;
}

function LoadingScreen() {
  return (
    <main className="mx-auto max-w-lg px-5 pt-14" aria-busy="true" aria-label="불러오는 중">
      <div className="h-8 w-40 animate-pulse rounded-lg bg-[#e5e8eb]" />
      <div className="mt-3 h-5 w-56 animate-pulse rounded-lg bg-[#e5e8eb]" />
      <div className="mt-8 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-3xl bg-white" />
        ))}
      </div>
    </main>
  );
}

function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 text-center">
      <p className="text-5xl" aria-hidden>
        🔍
      </p>
      <h1 className="mt-4 text-2xl font-bold">정산을 찾을 수 없어요</h1>
      <p className="mt-2 text-sub">삭제됐거나 다른 기기에서 만든 정산이에요.</p>
      <button
        type="button"
        className={buttonClass("primary", "lg", "mt-8 w-full max-w-xs")}
        onClick={() => navigate(routes().list, true)}
      >
        정산 목록으로
      </button>
    </main>
  );
}
