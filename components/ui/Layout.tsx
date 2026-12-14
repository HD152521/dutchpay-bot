"use client";

import { ChevronLeft } from "lucide-react";
import { useEffect, useRef, type HTMLAttributes, type ReactNode } from "react";

export function Page({ children }: { children: ReactNode }) {
  return <div className="mx-auto min-h-dvh max-w-lg pb-36">{children}</div>;
}

interface TopBarProps {
  onBack?: () => void;
  backLabel?: string;
  right?: ReactNode;
  children?: ReactNode;
}

export function TopBar({ onBack, backLabel = "뒤로", right, children }: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-1 bg-canvas/90 px-2 backdrop-blur-md">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label={backLabel}
          className="rounded-full p-2 text-ink transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-brand"
        >
          <ChevronLeft size={26} aria-hidden />
        </button>
      )}
      <div className="min-w-0 flex-1">{children}</div>
      {right}
    </header>
  );
}

/** 화면 진입 시 제목으로 포커스를 옮겨 스크린리더가 새 화면을 읽도록 */
export function PageTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1 ref={ref} tabIndex={-1} className={`outline-none ${className}`}>
      {children}
    </h1>
  );
}

export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30">
      <div className="mx-auto max-w-lg bg-gradient-to-t from-canvas via-canvas to-canvas/0 px-5 pt-6 pb-safe">
        {children}
      </div>
    </div>
  );
}

export function Card({
  children,
  className = "",
  as: Tag = "section",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div";
} & HTMLAttributes<HTMLElement>) {
  return (
    <Tag className={`rounded-3xl bg-white p-5 ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
