"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** 열릴 때 포커스할 요소 선택자 (기본: [data-autofocus]) */
  initialFocus?: string;
}

/** 네이티브 <dialog> 기반 바텀시트. 포커스 가두기, Esc 닫기, 포커스 복원을 브라우저가 처리합니다. */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  initialFocus,
}: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const previouslyFocused = document.activeElement as HTMLElement | null;
      dialog.showModal();
      const target = dialog.querySelector<HTMLElement>(
        initialFocus ?? "[data-autofocus]",
      );
      target?.focus();
      return () => {
        if (dialog.open) dialog.close();
        previouslyFocused?.focus?.({ preventScroll: true });
      };
    }
  }, [open, initialFocus]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      onCloseRef.current();
    };
    dialog.addEventListener("cancel", onCancel);
    return () => dialog.removeEventListener("cancel", onCancel);
  }, []);

  return (
    <dialog
      ref={ref}
      className="sheet shadow-2xl"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
        <>
          <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-2">
            <div>
              <h2 id={titleId} className="text-xl font-bold tracking-tight">
                {title}
              </h2>
              {description && (
                <p id={descId} className="mt-1 text-[15px] text-sub">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="-mr-2 -mt-1 rounded-full p-2 text-muted transition hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand"
            >
              <X size={22} aria-hidden />
            </button>
          </div>
          {children ? (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-2 pb-4">
              {children}
            </div>
          ) : (
            <div className="h-3" />
          )}
          {footer && (
            <div className="pb-safe border-t border-line/70 bg-white px-6 pt-3">
              {footer}
            </div>
          )}
        </>
      )}
    </dialog>
  );
}
