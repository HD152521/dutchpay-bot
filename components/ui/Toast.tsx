"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export interface ToastOptions {
  message: string;
  tone?: "default" | "error" | "success";
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}

interface ToastItem extends ToastOptions {
  key: number;
}

const ToastContext = createContext<(options: ToastOptions) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const counter = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback((options: ToastOptions) => {
    window.clearTimeout(timer.current);
    counter.current += 1;
    const item = { ...options, key: counter.current };
    setToast(item);
    timer.current = window.setTimeout(
      () => setToast((t) => (t?.key === item.key ? null : t)),
      options.duration ?? (options.onAction ? 6000 : 3200),
    );
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4"
        style={{ bottom: "calc(6.25rem + env(safe-area-inset-bottom))" }}
      >
        <div role="status" aria-live="polite" aria-atomic="true" className="w-full max-w-md">
          {toast && (
            <div
              key={toast.key}
              className="animate-toast-in pointer-events-auto flex items-center gap-3 rounded-2xl bg-[#2b323b]/95 px-4 py-3.5 text-[15px] text-white shadow-xl backdrop-blur"
            >
              {toast.tone === "error" ? (
                <CircleAlert size={20} className="shrink-0 text-[#ff8a95]" aria-hidden />
              ) : toast.tone === "success" ? (
                <CircleCheck size={20} className="shrink-0 text-[#6ee7b7]" aria-hidden />
              ) : null}
              <p className="min-w-0 flex-1 leading-snug">{toast.message}</p>
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    dismiss();
                  }}
                  className="shrink-0 rounded-lg px-2 py-1 font-semibold text-[#8ec5ff] hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
                >
                  {toast.actionLabel}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </ToastContext.Provider>
  );
}
