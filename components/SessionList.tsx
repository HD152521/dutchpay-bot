"use client";

import { ChevronRight, Copy, MoreHorizontal, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { formatDate, formatWon } from "@/lib/format";
import { navigate, routes } from "@/lib/router";
import { duplicateSession, newSession } from "@/lib/session";
import { settle, transferKey } from "@/lib/settle";
import { store } from "@/lib/store";
import { MAX_TITLE_LENGTH, type Session } from "@/lib/types";
import { Button } from "./ui/Button";
import { ConfirmDialog, PromptDialog } from "./ui/Dialogs";
import { BottomBar, Page, PageTitle } from "./ui/Layout";
import { Sheet } from "./ui/Sheet";
import { useToast } from "./ui/Toast";

type Action = { type: "menu" | "rename" | "delete"; id: string } | null;

export function SessionList({
  sessions,
  storageAvailable,
}: {
  sessions: Session[];
  storageAvailable: boolean;
}) {
  const toast = useToast();
  const [action, setAction] = useState<Action>(null);
  const sorted = useMemo(
    () => [...sessions].sort((a, b) => b.updatedAt - a.updatedAt),
    [sessions],
  );
  const target = action ? sessions.find((s) => s.id === action.id) : undefined;

  const create = () => {
    const session = newSession();
    store.add(session);
    navigate(routes().edit(session.id));
  };

  const remove = (id: string) => {
    const removed = store.remove(id);
    if (!removed) return;
    toast({
      message: `‘${removed.session.title}’ 정산을 삭제했어요`,
      actionLabel: "되돌리기",
      onAction: () => store.add(removed.session, removed.index),
    });
  };

  const duplicate = (session: Session) => {
    const copy = duplicateSession(session);
    store.add(copy, 0);
    toast({
      message: "정산을 복제했어요",
      tone: "success",
      actionLabel: "열기",
      onAction: () => navigate(routes().edit(copy.id)),
    });
  };

  return (
    <Page>
      <header className="px-5 pt-10 pb-6">
        <div className="flex items-center gap-2 text-brand">
          <span
            className="grid size-9 place-items-center rounded-xl bg-brand-bright text-xl"
            aria-hidden
          >
            🍞
          </span>
          <span className="text-[15px] font-bold">N빵 정산기</span>
        </div>
        <PageTitle className="mt-5 text-[28px] leading-tight font-bold tracking-tight">
          {sorted.length ? (
            <>
              정산 기록
              <span className="ml-2 text-brand-bright tabular">{sorted.length}</span>
            </>
          ) : (
            <>
              모임 정산,
              <br />
              30초면 끝나요
            </>
          )}
        </PageTitle>
        {sorted.length > 0 && (
          <p className="mt-2 text-[15px] text-sub">이 기기에만 저장돼요. 공유는 링크로 할 수 있어요.</p>
        )}
      </header>

      {!storageAvailable && (
        <div
          role="alert"
          className="mx-5 mb-4 flex gap-3 rounded-2xl bg-[#fff6e5] p-4 text-[15px] text-[#7a4a00]"
        >
          <TriangleAlert size={20} className="mt-0.5 shrink-0" aria-hidden />
          <p>이 브라우저에서는 저장이 안 돼요 (시크릿 모드 등). 창을 닫으면 입력한 내용이 사라져요.</p>
        </div>
      )}

      {sorted.length === 0 ? (
        <EmptyGuide />
      ) : (
        <ul className="space-y-3 px-5">
          {sorted.map((s) => (
            <li key={s.id}>
              <SessionCard session={s} onMore={() => setAction({ type: "menu", id: s.id })} />
            </li>
          ))}
        </ul>
      )}

      <BottomBar>
        <Button className="w-full" onClick={create}>
          <Plus size={20} aria-hidden />
          새 정산 시작하기
        </Button>
      </BottomBar>

      <Sheet
        open={action?.type === "menu" && !!target}
        onClose={() => setAction(null)}
        title={target?.title ?? ""}
      >
        {target && (
          <div className="grid gap-1 pb-2">
            <MenuItem
              icon={<Pencil size={20} aria-hidden />}
              label="이름 바꾸기"
              onClick={() => setAction({ type: "rename", id: target.id })}
            />
            <MenuItem
              icon={<Copy size={20} aria-hidden />}
              label="복제하기"
              onClick={() => {
                setAction(null);
                duplicate(target);
              }}
            />
            <MenuItem
              icon={<Trash2 size={20} aria-hidden />}
              label="삭제하기"
              danger
              onClick={() => setAction({ type: "delete", id: target.id })}
            />
          </div>
        )}
      </Sheet>

      <PromptDialog
        open={action?.type === "rename" && !!target}
        title="정산 이름 바꾸기"
        label="정산 이름"
        initialValue={target?.title ?? ""}
        maxLength={MAX_TITLE_LENGTH}
        onSubmit={(title) => target && store.update(target.id, (s) => ({ ...s, title }))}
        onClose={() => setAction(null)}
      />

      <ConfirmDialog
        open={action?.type === "delete" && !!target}
        title="이 정산을 삭제할까요?"
        description={target ? `‘${target.title}’의 사람과 지출 내역이 모두 지워져요.` : undefined}
        confirmLabel="삭제"
        danger
        onConfirm={() => target && remove(target.id)}
        onClose={() => setAction(null)}
      />
    </Page>
  );
}

function SessionCard({ session, onMore }: { session: Session; onMore: () => void }) {
  const summary = useMemo(() => {
    const result = settle(session.people, session.expenses, session.rounding);
    const done = new Set(session.doneTransfers);
    const transfers = result.rounding.transfers;
    return {
      total: result.total,
      count: transfers.length,
      done: transfers.filter((t) => done.has(transferKey(t))).length,
      ready: result.validExpenseIds.length > 0 && session.people.length > 1,
    };
  }, [session]);

  const status = !summary.ready
    ? { label: "입력 중", className: "bg-field text-sub" }
    : summary.count === 0 || summary.done === summary.count
      ? { label: "정산 완료", className: "bg-success-soft text-success" }
      : { label: `송금 ${summary.done}/${summary.count}`, className: "bg-brand-soft text-brand" };

  return (
    <div className="relative flex items-center rounded-3xl bg-white transition hover:shadow-md has-[a:active]:scale-[0.99]">
      <a
        href={`#${routes().edit(session.id)}`}
        onClick={(e) => {
          e.preventDefault();
          navigate(routes().edit(session.id));
        }}
        className="min-w-0 flex-1 rounded-3xl p-5 pr-2 outline-none focus-visible:ring-3 focus-visible:ring-brand-bright"
      >
        <div className="flex items-center gap-2">
          <span className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${status.className}`}>
            {status.label}
          </span>
          <span className="text-[13px] text-muted">{formatDate(session.updatedAt)}</span>
        </div>
        <p className="mt-2 truncate text-[17px] font-semibold">{session.title}</p>
        <p className="mt-0.5 text-[15px] text-sub">
          <span className="tabular font-semibold text-ink">{formatWon(summary.total)}</span>
          <span className="mx-1.5 text-line" aria-hidden>
            |
          </span>
          {session.people.length}명 · 지출 {session.expenses.length}건
        </p>
      </a>
      <button
        type="button"
        onClick={onMore}
        aria-label={`‘${session.title}’ 더보기`}
        className="mr-3 rounded-full p-2.5 text-muted transition hover:bg-field focus-visible:outline-2 focus-visible:outline-brand"
      >
        <MoreHorizontal size={22} aria-hidden />
      </button>
    </div>
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-14 items-center gap-3 rounded-2xl px-3 text-left text-[17px] font-medium transition hover:bg-field focus-visible:outline-2 focus-visible:outline-brand ${
        danger ? "text-danger" : "text-ink"
      }`}
    >
      {icon}
      <span className="flex-1">{label}</span>
      <ChevronRight size={18} className="text-muted" aria-hidden />
    </button>
  );
}

function EmptyGuide() {
  const steps = [
    { emoji: "🙋", title: "함께한 사람 추가", body: "이름을 입력하고 Enter. 쉼표로 여러 명도 한 번에." },
    { emoji: "🧾", title: "누가 얼마 냈는지 입력", body: "술 안 마신 친구는 빼고, 금액을 직접 나눌 수도 있어요." },
    { emoji: "💸", title: "송금 방법 확인 · 공유", body: "송금 횟수가 가장 적게 계산해서 카톡 문구로 만들어 드려요." },
  ];
  return (
    <section aria-labelledby="guide-title" className="px-5">
      <div className="rounded-3xl bg-white p-6">
        <h2 id="guide-title" className="text-[15px] font-semibold text-sub">
          이렇게 사용해요
        </h2>
        <ol className="mt-4 space-y-5">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span
                className="grid size-12 shrink-0 place-items-center rounded-2xl bg-field text-2xl"
                aria-hidden
              >
                {step.emoji}
              </span>
              <div>
                <p className="font-semibold">
                  <span className="sr-only">{i + 1}단계: </span>
                  {step.title}
                </p>
                <p className="mt-0.5 text-[15px] leading-relaxed text-sub">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="mt-4 px-1 text-center text-[13px] text-muted">
        회원가입 없이, 입력한 내용은 이 기기에만 저장돼요.
      </p>
    </section>
  );
}
