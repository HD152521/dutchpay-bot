"use client";

import { useSyncExternalStore } from "react";
import { sanitizeSession } from "./sanitize";
import type { Session } from "./types";

const STORAGE_KEY = "nbbang:data";
const BACKUP_KEY = "nbbang:backup";
const SCHEMA_VERSION = 1;

export interface AppData {
  sessions: Session[];
  /** 저장소를 사용할 수 없을 때 true (시크릿 모드 등) */
  storageAvailable: boolean;
}

interface StoredShape {
  version: number;
  sessions: unknown[];
}

let data: AppData | null = null;
const listeners = new Set<() => void>();
const errorListeners = new Set<(message: string) => void>();

function emit() {
  for (const l of listeners) l();
}

function migrate(raw: unknown): Session[] {
  if (typeof raw !== "object" || raw === null) return [];
  const shape = raw as Partial<StoredShape>;
  // 버전 1이 첫 스키마입니다. 이후 버전이 추가되면 여기서 순서대로 변환합니다.
  if (shape.version !== SCHEMA_VERSION || !Array.isArray(shape.sessions)) {
    throw new Error("unknown schema");
  }
  return shape.sessions
    .map(sanitizeSession)
    .filter((s): s is Session => s !== null);
}

function load(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { sessions: [], storageAvailable: true };
    try {
      return { sessions: migrate(JSON.parse(raw)), storageAvailable: true };
    } catch {
      // 읽을 수 없는 데이터는 지우지 않고 백업해 둡니다.
      try {
        window.localStorage.setItem(BACKUP_KEY, raw);
      } catch {
        /* 무시 */
      }
      return { sessions: [], storageAvailable: true };
    }
  } catch {
    return { sessions: [], storageAvailable: false };
  }
}

function persist() {
  if (!data) return;
  try {
    const payload: StoredShape = {
      version: SCHEMA_VERSION,
      sessions: data.sessions,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    for (const l of errorListeners) {
      l("저장 공간에 기록하지 못했어요. 브라우저 저장 공간을 확인해주세요.");
    }
  }
}

function ensure(): AppData {
  if (!data) data = load();
  return data;
}

function commit(sessions: Session[]) {
  data = { ...ensure(), sessions };
  persist();
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      data = load();
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getSnapshot = () => ensure();
const getServerSnapshot = () => null;

/** 서버 렌더링/하이드레이션 중에는 null을 돌려줍니다. */
export function useAppData(): AppData | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function onStoreError(listener: (message: string) => void) {
  errorListeners.add(listener);
  return () => {
    errorListeners.delete(listener);
  };
}

export function getSession(id: string): Session | undefined {
  return ensure().sessions.find((s) => s.id === id);
}

export const store = {
  add(session: Session, index = 0) {
    const sessions = [...ensure().sessions];
    sessions.splice(Math.min(index, sessions.length), 0, session);
    commit(sessions);
  },
  update(id: string, updater: (s: Session) => Session, touch = true) {
    commit(
      ensure().sessions.map((s) => {
        if (s.id !== id) return s;
        const next = updater(s);
        return touch ? { ...next, updatedAt: Date.now() } : next;
      }),
    );
  },
  replace(session: Session) {
    commit(ensure().sessions.map((s) => (s.id === session.id ? session : s)));
  },
  remove(id: string): { session: Session; index: number } | null {
    const sessions = ensure().sessions;
    const index = sessions.findIndex((s) => s.id === id);
    if (index === -1) return null;
    const session = sessions[index];
    commit(sessions.filter((s) => s.id !== id));
    return { session, index };
  },
  findByImportKey(key: string): Session | undefined {
    return ensure().sessions.find((s) => s.importKey === key);
  },
};
