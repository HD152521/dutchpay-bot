"use client";

import { Check, Trash2 } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { formatKoreanWon, formatNumber, formatWon } from "@/lib/format";
import { splitExpense, validateExpense } from "@/lib/settle";
import { MAX_AMOUNT, MAX_TITLE_LENGTH, type Expense, type Person } from "@/lib/types";
import { AmountInput } from "./ui/AmountInput";
import { Button } from "./ui/Button";
import { Sheet } from "./ui/Sheet";

interface ExpenseSheetProps {
  open: boolean;
  /** 편집할 지출 (새 지출이면 isNew=true) */
  expense: Expense | null;
  isNew: boolean;
  people: Person[];
  onSave: (expense: Expense) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const FORM_ID = "expense-form";

export function ExpenseSheet(props: ExpenseSheetProps) {
  const { open, expense, isNew, onClose, onDelete } = props;
  return (
    <Sheet
      open={open && !!expense}
      onClose={onClose}
      title={isNew ? "지출 추가" : "지출 수정"}
      initialFocus={isNew ? "[data-autofocus]" : "[data-none]"}
      footer={
        <div className="flex gap-2">
          {!isNew && expense && (
            <Button
              variant="danger"
              className="w-14 shrink-0 px-0"
              aria-label="이 지출 삭제"
              onClick={() => onDelete(expense.id)}
            >
              <Trash2 size={20} aria-hidden />
            </Button>
          )}
          <Button type="submit" form={FORM_ID} className="flex-1">
            {isNew ? "추가하기" : "저장하기"}
          </Button>
        </div>
      }
    >
      {open && expense && <ExpenseForm key={expense.id} {...props} expense={expense} />}
    </Sheet>
  );
}

const TITLE_SUGGESTIONS = ["1차 식사", "2차 술", "카페", "노래방", "택시", "숙소", "장보기"];
const QUICK_AMOUNTS = [
  { label: "+1천", value: 1_000 },
  { label: "+1만", value: 10_000 },
  { label: "+5만", value: 50_000 },
  { label: "+10만", value: 100_000 },
];

type FieldError = Partial<Record<"amount" | "payer" | "participants" | "custom", string>>;

function ExpenseForm({
  expense: initial,
  people,
  onSave,
}: ExpenseSheetProps & { expense: Expense }) {
  const [draft, setDraft] = useState<Expense>(() => ({
    ...initial,
    participantIds: initial.participantIds.filter((id) => people.some((p) => p.id === id)),
  }));
  const [errors, setErrors] = useState<FieldError>({});
  const ids = useId();
  const nameOf = useMemo(() => new Map(people.map((p) => [p.id, p.name])), [people]);
  const order = useMemo(() => people.map((p) => p.id), [people]);
  const participants = order.filter((id) => draft.participantIds.includes(id));

  const patch = (next: Partial<Expense>, clear?: keyof FieldError) => {
    setDraft((d) => ({ ...d, ...next }));
    if (clear) setErrors((e) => ({ ...e, [clear]: undefined }));
  };

  const toggleParticipant = (id: string) => {
    const has = draft.participantIds.includes(id);
    const participantIds = has
      ? draft.participantIds.filter((x) => x !== id)
      : order.filter((x) => x === id || draft.participantIds.includes(x));
    const customShares = { ...draft.customShares };
    if (has) delete customShares[id];
    else customShares[id] = customShares[id] ?? 0;
    patch({ participantIds, customShares }, "participants");
    setErrors((e) => ({ ...e, custom: undefined }));
  };

  const allSelected = participants.length === people.length;

  const equalShares = useMemo(
    () => splitExpense({ ...draft, splitMode: "equal" }, order),
    [draft, order],
  );

  const customSum = participants.reduce((s, id) => s + (draft.customShares[id] ?? 0), 0);
  const customGap = draft.amount - customSum;

  const fillEqually = () => {
    const customShares: Record<string, number> = {};
    for (const [id, v] of equalShares) customShares[id] = v;
    patch({ customShares }, "custom");
  };

  const submit = () => {
    const personIds = new Set(order);
    const clean: Expense = {
      ...draft,
      title: draft.title.trim(),
      participantIds: participants,
      customShares:
        draft.splitMode === "custom"
          ? Object.fromEntries(participants.map((id) => [id, draft.customShares[id] ?? 0]))
          : {},
    };
    const issue = validateExpense(clean, personIds);
    if (issue) {
      const field: keyof FieldError =
        issue.code === "custom-sum" ? "custom" : issue.code;
      setErrors({ [field]: issue.message });
      const el = document.getElementById(`${ids}-${field}`);
      el?.focus();
      el?.scrollIntoView?.({ block: "center", behavior: "smooth" });
      return;
    }
    onSave(clean);
  };

  const remainder = draft.amount > 0 && participants.length > 0 ? draft.amount % participants.length : 0;
  const payerName = nameOf.get(draft.payerId) ?? "";

  return (
    <form
      id={FORM_ID}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      noValidate
      className="space-y-7 pb-2"
    >
      {/* 항목명 */}
      <div>
        <label htmlFor={`${ids}-title`} className="mb-2 block text-sm font-semibold text-sub">
          어디에 썼나요? <span className="font-normal text-muted">(선택)</span>
        </label>
        <input
          id={`${ids}-title`}
          data-autofocus
          value={draft.title}
          maxLength={MAX_TITLE_LENGTH}
          onChange={(e) => patch({ title: e.target.value })}
          placeholder="예: 1차 고기집"
          enterKeyHint="next"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              document.getElementById(`${ids}-amount`)?.focus();
            }
          }}
          className="h-13 w-full rounded-2xl bg-field px-4 text-[17px] outline-none ring-2 ring-transparent transition placeholder:text-muted focus:bg-white focus:ring-brand-bright"
        />
        <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="자주 쓰는 항목">
          {TITLE_SUGGESTIONS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => patch({ title: t })}
              className="shrink-0 rounded-full border border-line px-3 py-1.5 text-sm text-sub transition hover:bg-field focus-visible:outline-2 focus-visible:outline-brand"
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* 금액 */}
      <div>
        <label htmlFor={`${ids}-amount`} className="mb-1 block text-sm font-semibold text-sub">
          얼마였나요?
        </label>
        <div
          className={`border-b-2 pb-1 transition focus-within:border-brand-bright ${
            errors.amount ? "border-danger" : "border-line"
          }`}
        >
          <AmountInput
            id={`${ids}-amount`}
            value={draft.amount}
            onValueChange={(amount) => patch({ amount }, "amount")}
            placeholder="0"
            aria-invalid={!!errors.amount}
            aria-describedby={`${ids}-amount-hint`}
            inputClassName="h-14 bg-transparent text-[32px] font-bold tracking-tight placeholder:text-[#c4cad1]"
            className="text-2xl"
          />
        </div>
        <p id={`${ids}-amount-hint`} className="mt-2 min-h-5 text-sm" aria-live="polite">
          {errors.amount ? (
            <span className="text-danger">{errors.amount}</span>
          ) : draft.amount > 0 ? (
            <span className="text-sub">{formatKoreanWon(draft.amount)}</span>
          ) : null}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="금액 빠르게 더하기">
          {QUICK_AMOUNTS.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => patch({ amount: Math.min(MAX_AMOUNT, draft.amount + q.value) }, "amount")}
              className="rounded-full bg-field px-3 py-1.5 text-sm font-medium text-sub transition hover:bg-[#e8ebee] focus-visible:outline-2 focus-visible:outline-brand"
            >
              {q.label}
            </button>
          ))}
          {draft.amount > 0 && (
            <button
              type="button"
              onClick={() => patch({ amount: 0 })}
              className="rounded-full px-3 py-1.5 text-sm text-muted transition hover:bg-field focus-visible:outline-2 focus-visible:outline-brand"
            >
              지우기
            </button>
          )}
        </div>
      </div>

      {/* 낸 사람 */}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-sub">누가 냈나요?</legend>
        <div className="flex flex-wrap gap-2" id={`${ids}-payer`} tabIndex={-1}>
          {people.map((p) => (
            <ChipChoice
              key={p.id}
              type="radio"
              name={`${ids}-payer-radio`}
              checked={draft.payerId === p.id}
              onChange={() => patch({ payerId: p.id }, "payer")}
            >
              {p.name}
            </ChipChoice>
          ))}
        </div>
        {errors.payer && <p className="mt-2 text-sm text-danger">{errors.payer}</p>}
      </fieldset>

      {/* 참여한 사람 */}
      <fieldset>
        <div className="mb-2 flex items-center justify-between">
          <legend className="text-sm font-semibold text-sub">
            누가 함께했나요?{" "}
            <span className="tabular font-normal text-muted">
              {participants.length}/{people.length}명
            </span>
          </legend>
          <button
            type="button"
            onClick={() => {
              const next = allSelected ? [] : order;
              const customShares: Record<string, number> = {};
              for (const id of next) customShares[id] = draft.customShares[id] ?? 0;
              patch({ participantIds: next, customShares }, "participants");
            }}
            className="rounded-lg px-2 py-1 text-sm font-semibold text-brand hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand"
          >
            {allSelected ? "전체 해제" : "전체 선택"}
          </button>
        </div>
        <div className="flex flex-wrap gap-2" id={`${ids}-participants`} tabIndex={-1}>
          {people.map((p) => (
            <ChipChoice
              key={p.id}
              type="checkbox"
              checked={draft.participantIds.includes(p.id)}
              onChange={() => toggleParticipant(p.id)}
            >
              {p.name}
            </ChipChoice>
          ))}
        </div>
        {errors.participants ? (
          <p className="mt-2 text-sm text-danger" role="alert">
            {errors.participants}
          </p>
        ) : (
          payerName &&
          participants.length > 0 &&
          !participants.includes(draft.payerId) && (
            <p className="mt-2 text-sm text-sub">
              {payerName}님은 돈만 내고 나눠 내지는 않아요.
            </p>
          )
        )}
      </fieldset>

      {/* 나누는 방식 */}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-sub">어떻게 나눌까요?</legend>
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-field p-1">
          {(
            [
              ["equal", "똑같이 나누기"],
              ["custom", "금액 직접 입력"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="relative">
              <input
                type="radio"
                name={`${ids}-mode`}
                value={value}
                checked={draft.splitMode === value}
                onChange={() => {
                  if (value === "custom" && customSum === 0) {
                    const customShares: Record<string, number> = {};
                    for (const [id, v] of equalShares) customShares[id] = v;
                    patch({ splitMode: value, customShares }, "custom");
                  } else {
                    patch({ splitMode: value }, "custom");
                  }
                }}
                className="peer sr-only"
              />
              <span className="flex h-11 cursor-pointer items-center justify-center rounded-xl text-[15px] font-semibold text-muted transition peer-checked:bg-white peer-checked:text-ink peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                {label}
              </span>
            </label>
          ))}
        </div>

        {draft.splitMode === "equal" ? (
          participants.length > 0 &&
          draft.amount > 0 && (
            <div className="mt-3 rounded-2xl bg-brand-soft/60 px-4 py-3 text-[15px]">
              <p>
                1인당{" "}
                <strong className="tabular text-brand">
                  {formatWon(Math.floor(draft.amount / participants.length))}
                </strong>
                <span className="text-sub"> × {participants.length}명</span>
              </p>
              {remainder > 0 && (
                <p className="mt-1 text-sm text-sub">
                  나누어 떨어지지 않는 {remainder}원은{" "}
                  {participants.includes(draft.payerId)
                    ? `${payerName}님(결제한 사람)이 부담해요.`
                    : `앞 순서 ${remainder}명이 1원씩 더 부담해요.`}
                </p>
              )}
            </div>
          )
        ) : (
          <div className="mt-3" id={`${ids}-custom`} tabIndex={-1}>
            {participants.length === 0 ? (
              <p className="text-sm text-muted">함께한 사람을 먼저 골라주세요.</p>
            ) : (
              <>
                <ul className="divide-y divide-line/70">
                  {participants.map((id) => (
                    <li key={id} className="flex items-center gap-3 py-2">
                      <label
                        htmlFor={`${ids}-share-${id}`}
                        className="w-24 shrink-0 truncate font-medium"
                      >
                        {nameOf.get(id)}
                      </label>
                      <AmountInput
                        id={`${ids}-share-${id}`}
                        value={draft.customShares[id] ?? 0}
                        emptyWhenZero={false}
                        onValueChange={(v) =>
                          patch({ customShares: { ...draft.customShares, [id]: v } }, "custom")
                        }
                        className="flex-1"
                        inputClassName="h-11 rounded-xl bg-field px-3 text-right text-[17px] font-semibold focus:bg-white focus:ring-2 focus:ring-brand-bright"
                        suffix=""
                        aria-label={`${nameOf.get(id)} 부담 금액 (원)`}
                      />
                      <span className="text-sub" aria-hidden>
                        원
                      </span>
                    </li>
                  ))}
                </ul>
                <div
                  className={`mt-3 flex items-center justify-between rounded-2xl px-4 py-3 text-[15px] ${
                    customGap === 0
                      ? "bg-success-soft text-success"
                      : errors.custom
                        ? "bg-danger-soft text-danger"
                        : "bg-field text-sub"
                  }`}
                  aria-live="polite"
                >
                  <span className="flex items-center gap-1.5 font-semibold">
                    {customGap === 0 ? (
                      <>
                        <Check size={18} aria-hidden /> 금액이 딱 맞아요
                      </>
                    ) : customGap > 0 ? (
                      <>남은 금액 {formatWon(customGap)}</>
                    ) : (
                      <>{formatWon(-customGap)} 초과</>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={fillEqually}
                    className="rounded-lg px-2 py-1 text-sm font-semibold text-brand hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    똑같이 채우기
                  </button>
                </div>
                {errors.custom && (
                  <p className="mt-2 text-sm text-danger" role="alert">
                    나눈 금액의 합이 {formatNumber(draft.amount)}원이 되어야 해요 ({errors.custom})
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </fieldset>

    </form>
  );
}

function ChipChoice({
  type,
  name,
  checked,
  onChange,
  children,
}: {
  type: "radio" | "checkbox";
  name?: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label className="relative cursor-pointer">
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        className="peer sr-only"
      />
      <span className="inline-flex h-10 items-center gap-1 rounded-full border border-line bg-white px-4 text-[15px] font-medium text-sub transition select-none peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-bright active:scale-95">
        {type === "checkbox" && checked && <Check size={16} aria-hidden className="animate-pop" />}
        {children}
      </span>
    </label>
  );
}
