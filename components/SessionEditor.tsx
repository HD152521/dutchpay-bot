"use client";

import { ChevronRight, Pencil, Plus, Receipt, UserPlus, X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { formatWon, josa } from "@/lib/format";
import { createId } from "@/lib/id";
import { goBack, navigate, routes } from "@/lib/router";
import { newExpense } from "@/lib/session";
import { computeBalances, validateExpense } from "@/lib/settle";
import { store } from "@/lib/store";
import {
  MAX_NAME_LENGTH,
  MAX_PEOPLE,
  MAX_TITLE_LENGTH,
  type Expense,
  type Person,
  type Session,
} from "@/lib/types";
import { ExpenseSheet } from "./ExpenseSheet";
import { Button } from "./ui/Button";
import { ConfirmDialog, PromptDialog } from "./ui/Dialogs";
import { BottomBar, Card, Page, PageTitle, TopBar } from "./ui/Layout";
import { Avatar } from "./ui/Avatar";
import { useToast } from "./ui/Toast";

type Modal =
  | { type: "title" }
  | { type: "person"; id: string }
  | { type: "remove-person"; id: string }
  | { type: "expense"; expense: Expense; isNew: boolean }
  | null;

/** 사람을 지우면서 지출 정보도 함께 정리 */
function withoutPerson(session: Session, personId: string): Session {
  return {
    ...session,
    people: session.people.filter((p) => p.id !== personId),
    expenses: session.expenses
      .filter((e) => e.payerId !== personId)
      .map((e) => {
        if (!e.participantIds.includes(personId)) return e;
        const customShares = { ...e.customShares };
        delete customShares[personId];
        return {
          ...e,
          participantIds: e.participantIds.filter((id) => id !== personId),
          // 직접 입력 금액은 합계가 깨지므로 균등 분할로 돌립니다.
          splitMode: "equal" as const,
          customShares: e.splitMode === "custom" ? {} : customShares,
        };
      }),
  };
}

export function SessionEditor({ session }: { session: Session }) {
  const toast = useToast();
  const [modal, setModal] = useState<Modal>(null);
  const update = (fn: (s: Session) => Session) => store.update(session.id, fn);

  const personIds = useMemo(() => new Set(session.people.map((p) => p.id)), [session.people]);
  const nameOf = useMemo(
    () => new Map(session.people.map((p) => [p.id, p.name])),
    [session.people],
  );
  const { total, validExpenseIds } = useMemo(
    () => computeBalances(session.people, session.expenses),
    [session.people, session.expenses],
  );

  const restore = (snapshot: Session) => () => store.replace({ ...snapshot, updatedAt: Date.now() });

  const removePerson = (id: string) => {
    const name = nameOf.get(id);
    const snapshot = session;
    update((s) => withoutPerson(s, id));
    setModal(null);
    toast({ message: `${name}님을 뺐어요`, actionLabel: "되돌리기", onAction: restore(snapshot) });
  };

  const requestRemovePerson = (id: string) => {
    const paid = session.expenses.some((e) => e.payerId === id);
    if (paid) setModal({ type: "remove-person", id });
    else removePerson(id);
  };

  const openNewExpense = () => {
    if (session.people.length === 0) {
      toast({ message: "함께한 사람을 먼저 추가해주세요", tone: "error" });
      document.getElementById("person-input")?.focus();
      return;
    }
    setModal({ type: "expense", expense: newExpense(session), isNew: true });
  };

  const saveExpense = (expense: Expense, isNew: boolean) => {
    update((s) => ({
      ...s,
      expenses: isNew
        ? [...s.expenses, expense]
        : s.expenses.map((e) => (e.id === expense.id ? expense : e)),
    }));
    setModal(null);
    if (isNew) toast({ message: `${expense.title || "지출"} ${formatWon(expense.amount)}을 추가했어요`, tone: "success" });
  };

  const deleteExpense = (id: string) => {
    const target = session.expenses.find((e) => e.id === id);
    const snapshot = session;
    update((s) => ({ ...s, expenses: s.expenses.filter((e) => e.id !== id) }));
    setModal(null);
    toast({
      message: `‘${target?.title || "지출"}’${josa(target?.title || "지출", "을", "를")} 삭제했어요`,
      actionLabel: "되돌리기",
      onAction: restore(snapshot),
    });
  };

  const goResult = () => {
    if (session.people.length < 2) {
      toast({ message: "정산하려면 2명 이상 필요해요", tone: "error" });
      document.getElementById("person-input")?.focus();
      return;
    }
    if (validExpenseIds.length === 0) {
      toast({
        message: session.expenses.length ? "확인이 필요한 지출을 먼저 고쳐주세요" : "지출을 1건 이상 추가해주세요",
        tone: "error",
      });
      return;
    }
    navigate(routes().result(session.id));
  };

  const personModal = modal?.type === "person" || modal?.type === "remove-person" ? modal : null;
  const editingPerson = personModal ? session.people.find((p) => p.id === personModal.id) : undefined;
  const invalidCount = session.expenses.length - validExpenseIds.length;

  return (
    <Page>
      <TopBar onBack={() => goBack(routes().list)} backLabel="정산 목록으로" />

      <div className="px-5 pt-2 pb-6">
        <PageTitle className="text-[26px] leading-tight font-bold tracking-tight">
          <button
            type="button"
            onClick={() => setModal({ type: "title" })}
            className="group -ml-1 flex max-w-full items-center gap-2 rounded-xl px-1 text-left focus-visible:outline-2 focus-visible:outline-brand"
          >
            <span className="truncate">{session.title}</span>
            <Pencil size={18} className="shrink-0 text-muted transition group-hover:text-sub" aria-hidden />
            <span className="sr-only">이름 바꾸기</span>
          </button>
        </PageTitle>
        <p className="mt-1 text-[15px] text-sub">
          총 <span className="tabular font-semibold text-ink">{formatWon(total)}</span>
          {session.people.length > 0 && <> · {session.people.length}명</>}
        </p>
      </div>

      <div className="space-y-3 px-3 sm:px-5">
        <PeopleSection
          people={session.people}
          onAdd={(names) => {
            const added: Person[] = names.map((name) => ({ id: createId(), name }));
            const equalExpenses = session.expenses.filter((e) => e.splitMode === "equal").length;
            update((s) => ({ ...s, people: [...s.people, ...added] }));
            if (equalExpenses > 0) {
              const ids = added.map((p) => p.id);
              const label = added.length === 1 ? `${added[0].name}님` : `${added.length}명`;
              toast({
                message: `${label}을 기존 지출 ${equalExpenses}건에도 넣을까요?`,
                actionLabel: "넣기",
                onAction: () =>
                  update((s) => ({
                    ...s,
                    expenses: s.expenses.map((e) =>
                      e.splitMode === "equal"
                        ? { ...e, participantIds: [...e.participantIds, ...ids] }
                        : e,
                    ),
                  })),
              });
            }
          }}
          onEdit={(id) => setModal({ type: "person", id })}
          onRemove={requestRemovePerson}
        />

        <Card aria-labelledby="expenses-title">
          <div className="flex items-baseline justify-between">
            <h2 id="expenses-title" className="text-lg font-bold">
              지출 내역{" "}
              <span className="tabular text-brand-bright">{session.expenses.length || ""}</span>
            </h2>
            {invalidCount > 0 && (
              <span className="text-sm font-medium text-danger">확인 필요 {invalidCount}건</span>
            )}
          </div>

          {session.expenses.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <span className="grid size-14 place-items-center rounded-2xl bg-field text-muted" aria-hidden>
                <Receipt size={26} />
              </span>
              <p className="mt-3 font-semibold">아직 지출이 없어요</p>
              <p className="mt-1 text-[15px] text-sub">
                {session.people.length === 0
                  ? "위에서 함께한 사람을 먼저 추가해주세요."
                  : "1차 식사, 2차 술처럼 결제한 내역을 하나씩 추가해주세요."}
              </p>
              {session.people.length > 0 && (
                <Button variant="secondary" size="md" className="mt-4" onClick={openNewExpense}>
                  <Plus size={18} aria-hidden /> 첫 지출 추가하기
                </Button>
              )}
            </div>
          ) : (
            <ul className="mt-2 -mx-2">
              {session.expenses.map((e) => {
                const issue = validateExpense(e, personIds);
                const count = e.participantIds.filter((id) => personIds.has(id)).length;
                return (
                  <li key={e.id} className="animate-fade-in">
                    <button
                      type="button"
                      onClick={() => setModal({ type: "expense", expense: e, isNew: false })}
                      className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left transition hover:bg-field focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{e.title || "이름 없는 지출"}</p>
                        <p className={`mt-0.5 truncate text-sm ${issue ? "text-danger" : "text-sub"}`}>
                          {issue
                            ? issue.message
                            : `${nameOf.get(e.payerId)} 결제 · ${
                                count === session.people.length ? "모두" : `${count}명`
                              }${e.splitMode === "custom" ? " · 직접 입력" : ""}`}
                        </p>
                      </div>
                      <span className="tabular shrink-0 text-[17px] font-bold">{formatWon(e.amount)}</span>
                      <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <BottomBar>
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={openNewExpense}>
            <Plus size={20} aria-hidden /> 지출 추가
          </Button>
          <Button className="flex-[1.4]" onClick={goResult}>
            정산하기
          </Button>
        </div>
      </BottomBar>

      <PromptDialog
        open={modal?.type === "title"}
        title="정산 이름 바꾸기"
        label="정산 이름"
        initialValue={session.title}
        maxLength={MAX_TITLE_LENGTH}
        onSubmit={(title) => update((s) => ({ ...s, title }))}
        onClose={() => setModal(null)}
      />

      <PromptDialog
        open={modal?.type === "person" && !!editingPerson}
        title="이름 바꾸기"
        label="이름"
        initialValue={editingPerson?.name ?? ""}
        maxLength={MAX_NAME_LENGTH}
        validate={(name) =>
          session.people.some((p) => p.name === name && p.id !== editingPerson?.id)
            ? "이미 있는 이름이에요"
            : null
        }
        onSubmit={(name) =>
          editingPerson &&
          update((s) => ({
            ...s,
            people: s.people.map((p) => (p.id === editingPerson.id ? { ...p, name } : p)),
          }))
        }
        onClose={() => setModal(null)}
      />

      <ConfirmDialog
        open={modal?.type === "remove-person" && !!editingPerson}
        title={`${editingPerson?.name ?? ""}님을 뺄까요?`}
        description={`${editingPerson?.name ?? ""}님이 결제한 지출 ${
          session.expenses.filter((e) => e.payerId === editingPerson?.id).length
        }건도 함께 삭제돼요.`}
        confirmLabel="빼기"
        danger
        onConfirm={() => editingPerson && removePerson(editingPerson.id)}
        onClose={() => setModal(null)}
      />

      <ExpenseSheet
        open={modal?.type === "expense"}
        expense={modal?.type === "expense" ? modal.expense : null}
        isNew={modal?.type === "expense" && modal.isNew}
        people={session.people}
        onSave={(e) => saveExpense(e, modal?.type === "expense" && modal.isNew)}
        onDelete={deleteExpense}
        onClose={() => setModal(null)}
      />
    </Page>
  );
}

function PeopleSection({
  people,
  onAdd,
  onEdit,
  onRemove,
}: {
  people: Person[];
  onAdd: (names: string[]) => void;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();

  const submit = () => {
    const names = draft
      .split(/[,，、\n]/)
      .map((n) => n.trim())
      .filter(Boolean);
    if (names.length === 0) {
      setError("이름을 입력해주세요");
      return;
    }
    const existing = new Set(people.map((p) => p.name));
    const accepted: string[] = [];
    const problems: string[] = [];
    for (const raw of names) {
      const name = raw.slice(0, MAX_NAME_LENGTH);
      if (existing.has(name)) {
        problems.push(`‘${name}’님은 이미 있어요`);
        continue;
      }
      if (people.length + accepted.length >= MAX_PEOPLE) {
        problems.push(`최대 ${MAX_PEOPLE}명까지 추가할 수 있어요`);
        break;
      }
      existing.add(name);
      accepted.push(name);
    }
    if (accepted.length) onAdd(accepted);
    setDraft(problems.length && !accepted.length ? draft : "");
    setError(problems[0] ?? null);
  };

  return (
    <Card aria-labelledby="people-title">
      <h2 id="people-title" className="text-lg font-bold">
        함께한 사람 <span className="tabular text-brand-bright">{people.length || ""}</span>
      </h2>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="person-input" className="sr-only">
          이름 (쉼표로 여러 명 입력 가능)
        </label>
        <input
          id="person-input"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            // 한글 조합 중 Enter는 무시 (마지막 글자 중복 방지)
            if (e.key === "Enter" && e.nativeEvent.isComposing) e.preventDefault();
          }}
          placeholder={people.length ? "이름 입력 후 Enter" : "예: 민수, 지영, 현우"}
          enterKeyHint="enter"
          autoComplete="off"
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={`h-12 min-w-0 flex-1 rounded-2xl bg-field px-4 text-[16px] outline-none ring-2 transition placeholder:text-muted focus:bg-white ${
            error ? "ring-danger" : "ring-transparent focus:ring-brand-bright"
          }`}
        />
        <Button type="submit" size="md" variant="secondary" className="shrink-0" aria-label="사람 추가">
          <UserPlus size={20} aria-hidden />
          <span className="hidden sm:inline">추가</span>
        </Button>
      </form>
      <p id={errorId} className="mt-1.5 min-h-5 text-sm text-danger" role={error ? "alert" : undefined}>
        {error ?? (people.length === 0 ? <span className="text-muted">쉼표로 구분하면 여러 명을 한 번에 넣을 수 있어요.</span> : null)}
      </p>

      {people.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-2" aria-label="함께한 사람 목록">
          {people.map((p) => (
            <li
              key={p.id}
              className="animate-pop flex h-10 items-center rounded-full bg-field pl-1 text-[15px] font-medium"
            >
              <button
                type="button"
                onClick={() => onEdit(p.id)}
                className="flex h-8 items-center gap-1.5 rounded-full pr-1 pl-1 focus-visible:outline-2 focus-visible:outline-brand"
                aria-label={`${p.name} 이름 바꾸기`}
              >
                <Avatar name={p.name} />
                {p.name}
              </button>
              <button
                type="button"
                onClick={() => onRemove(p.id)}
                className="ml-0.5 grid size-8 place-items-center rounded-full text-muted transition hover:bg-black/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
                aria-label={`${p.name} 빼기`}
              >
                <X size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
