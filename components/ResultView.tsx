"use client";

import { ArrowRight, Check, ChevronDown, Copy, Link2, PartyPopper, Share2, TriangleAlert } from "lucide-react";
import { useId, useMemo } from "react";
import { copyText, shareText } from "@/lib/clipboard";
import { formatNumber, formatSignedWon, formatWon } from "@/lib/format";
import { goBack, routes } from "@/lib/router";
import { buildShareUrl } from "@/lib/share";
import { buildShareText, roundingLabel } from "@/lib/shareText";
import { settle, splitExpense, transferKey, type RoundedTransfer } from "@/lib/settle";
import { store } from "@/lib/store";
import { ROUNDING_MODES, ROUNDING_UNITS, type Session } from "@/lib/types";
import { Avatar } from "./ui/Avatar";
import { Button } from "./ui/Button";
import { BottomBar, Card, Page, PageTitle, TopBar } from "./ui/Layout";
import { useToast } from "./ui/Toast";

export function ResultView({ session }: { session: Session }) {
  const toast = useToast();
  const update = (fn: (s: Session) => Session) => store.update(session.id, fn);
  const result = useMemo(
    () => settle(session.people, session.expenses, session.rounding),
    [session.people, session.expenses, session.rounding],
  );
  const nameOf = useMemo(() => new Map(session.people.map((p) => [p.id, p.name])), [session.people]);
  const done = useMemo(() => new Set(session.doneTransfers), [session.doneTransfers]);
  const transfers = result.rounding.transfers;
  const doneCount = transfers.filter((t) => done.has(transferKey(t))).length;
  const allDone = transfers.length > 0 && doneCount === transfers.length;
  const text = useMemo(() => buildShareText(session, result), [session, result]);

  const toggleDone = (t: RoundedTransfer) => {
    const key = transferKey(t);
    update((s) => {
      // 현재 송금 목록에 없는 오래된 키는 정리
      const valid = new Set(transfers.map(transferKey));
      const current = s.doneTransfers.filter((k) => valid.has(k));
      return {
        ...s,
        doneTransfers: current.includes(key) ? current.filter((k) => k !== key) : [...current, key],
      };
    });
  };

  const copyMessage = async () => {
    const ok = await copyText(text);
    toast(
      ok
        ? { message: "복사했어요. 카톡 대화방에 붙여넣어 주세요", tone: "success" }
        : { message: "복사하지 못했어요. 미리보기에서 직접 복사해주세요", tone: "error" },
    );
  };

  const copyLink = async () => {
    const ok = await copyText(buildShareUrl(session));
    toast(
      ok
        ? { message: "링크를 복사했어요. 받은 사람이 열면 정산을 그대로 불러와요", tone: "success" }
        : { message: "링크를 복사하지 못했어요", tone: "error" },
    );
  };

  const share = async () => {
    const res = await shareText({ title: `${session.title} 정산`, text, url: buildShareUrl(session) });
    if (res === false) await copyMessage();
  };

  const average = session.people.length ? Math.round(result.total / session.people.length) : 0;

  return (
    <Page>
      <TopBar
        onBack={() => goBack(routes().edit(session.id))}
        backLabel="지출 수정으로 돌아가기"
        right={
          <button
            type="button"
            onClick={copyLink}
            aria-label="공유 링크 복사"
            className="mr-1 rounded-full p-2.5 text-ink transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Link2 size={22} aria-hidden />
          </button>
        }
      >
        <p className="truncate px-1 text-[15px] font-semibold text-sub">{session.title}</p>
      </TopBar>

      <div className="px-5 pt-3 pb-7">
        <PageTitle className="text-[15px] font-medium text-sub">총 지출</PageTitle>
        <p className="tabular mt-1 text-[40px] leading-none font-bold tracking-tight">
          {formatNumber(result.total)}
          <span className="ml-1 text-[28px]">원</span>
        </p>
        <p className="mt-3 text-[15px] text-sub">
          {session.people.length}명 · 지출 {result.validExpenseIds.length}건 · 1인 평균 약{" "}
          <span className="tabular">{formatWon(average)}</span>
        </p>
      </div>

      <div className="space-y-3 px-3 sm:px-5">
        {result.invalidExpenseIds.length > 0 && (
          <div role="alert" className="flex gap-3 rounded-2xl bg-[#fff6e5] p-4 text-[15px] text-[#7a4a00]">
            <TriangleAlert size={20} className="mt-0.5 shrink-0" aria-hidden />
            <p>
              입력이 덜 된 지출 {result.invalidExpenseIds.length}건은 정산에서 뺐어요. 수정 화면에서 확인해주세요.
            </p>
          </div>
        )}

        {/* 송금 목록 */}
        <Card aria-labelledby="transfers-title">
          <div className="flex items-center justify-between gap-2">
            <h2 id="transfers-title" className="text-lg font-bold">
              {transfers.length ? `${transfers.length}번만 보내면 끝나요` : "보낼 돈이 없어요"}
            </h2>
            {transfers.length > 0 && (
              <span className="tabular shrink-0 text-sm font-semibold text-brand">
                {doneCount}/{transfers.length} 완료
              </span>
            )}
          </div>
          {transfers.length > 0 && (
            <div
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-field"
              role="progressbar"
              aria-label="송금 진행률"
              aria-valuemin={0}
              aria-valuemax={transfers.length}
              aria-valuenow={doneCount}
            >
              <div
                className="h-full rounded-full bg-brand-bright transition-[width] duration-500"
                style={{ width: `${(doneCount / transfers.length) * 100}%` }}
              />
            </div>
          )}

          {transfers.length === 0 ? (
            <p className="mt-3 text-[15px] text-sub">모두 자기 몫만큼 딱 맞게 냈어요. ✨</p>
          ) : (
            <ul className="mt-3 -mx-2">
              {transfers.map((t) => {
                const key = transferKey(t);
                const checked = done.has(key);
                return (
                  <li key={key}>
                    <label
                      className={`flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-3 transition hover:bg-field has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${
                        checked ? "opacity-60" : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="peer sr-only"
                        checked={checked}
                        onChange={() => toggleDone(t)}
                        aria-label={`${nameOf.get(t.from)}님이 ${nameOf.get(t.to)}님에게 ${formatWon(t.amount)} 송금 완료`}
                      />
                      <span
                        className={`grid size-7 shrink-0 place-items-center rounded-full border-2 transition ${
                          checked ? "border-brand-bright bg-brand-bright text-white" : "border-line text-transparent"
                        }`}
                        aria-hidden
                      >
                        <Check size={16} strokeWidth={3} className={checked ? "animate-pop" : ""} />
                      </span>
                      <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[16px] font-semibold" aria-hidden>
                        <span className={`truncate ${checked ? "line-through" : ""}`}>{nameOf.get(t.from)}</span>
                        <ArrowRight size={16} className="shrink-0 text-muted" />
                        <span className={`truncate ${checked ? "line-through" : ""}`}>{nameOf.get(t.to)}</span>
                      </span>
                      <span className="shrink-0 text-right" aria-hidden>
                        <span className="tabular block text-[17px] font-bold">{formatWon(t.amount)}</span>
                        {t.diff !== 0 && (
                          <span className="tabular block text-xs text-muted">원래 {formatWon(t.exact)}</span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}

          {allDone && (
            <div className="animate-fade-in mt-3 flex items-center gap-2 rounded-2xl bg-success-soft px-4 py-3 font-semibold text-success">
              <PartyPopper size={20} aria-hidden /> 정산 끝! 모두 송금을 마쳤어요
            </div>
          )}
          {transfers.length > 0 && !allDone && (
            <p className="mt-2 text-sm text-muted">보낸 사람은 눌러서 완료 표시를 해두세요.</p>
          )}
        </Card>

        <RoundingCard session={session} totalDiff={result.rounding.totalDiff} droppedCount={result.rounding.dropped.length} onChange={update} />

        {/* 사람별 내역 */}
        <Card aria-labelledby="people-result-title">
          <h2 id="people-result-title" className="text-lg font-bold">
            사람별 내역
          </h2>
          <ul className="mt-2 divide-y divide-line/70">
            {result.rows.map((row) => {
              const name = nameOf.get(row.personId) ?? "";
              const items = session.expenses
                .filter((e) => result.validExpenseIds.includes(e.id))
                .map((e) => ({
                  expense: e,
                  share: splitExpense(e, session.people.map((p) => p.id)).get(row.personId) ?? 0,
                  paid: e.payerId === row.personId ? e.amount : 0,
                }))
                .filter((x) => x.share > 0 || x.paid > 0);
              return (
                <li key={row.personId}>
                  <details className="group">
                    <summary className="-mx-2 flex cursor-pointer list-none items-center gap-3 rounded-2xl px-2 py-3 transition hover:bg-field focus-visible:outline-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
                      <Avatar name={name} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{name}</span>
                        <span className="tabular block text-[13px] text-sub">
                          낸 돈 {formatWon(row.paid)} · 쓴 돈 {formatWon(row.spent)}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span
                          className={`tabular block font-bold ${
                            row.net > 0 ? "text-brand" : row.net < 0 ? "text-danger" : "text-sub"
                          }`}
                        >
                          {formatSignedWon(row.net)}
                        </span>
                        <span className="block text-xs text-muted">
                          {row.net > 0 ? "받을 돈" : row.net < 0 ? "보낼 돈" : "딱 맞아요"}
                        </span>
                      </span>
                      <ChevronDown size={18} className="shrink-0 text-muted transition group-open:rotate-180" aria-hidden />
                    </summary>
                    <ul className="mb-3 ml-[3.25rem] space-y-1.5 rounded-2xl bg-field p-3 text-sm">
                      {items.length === 0 ? (
                        <li className="text-sub">참여한 지출이 없어요</li>
                      ) : (
                        items.map(({ expense, share, paid }) => (
                          <li key={expense.id} className="flex justify-between gap-3">
                            <span className="min-w-0 truncate text-sub">
                              {expense.title || "이름 없는 지출"}
                              {paid > 0 && <span className="ml-1 text-brand">(결제 {formatWon(paid)})</span>}
                            </span>
                            <span className="tabular shrink-0 font-medium">{formatWon(share)}</span>
                          </li>
                        ))
                      )}
                    </ul>
                  </details>
                </li>
              );
            })}
          </ul>
        </Card>

        <ShareCard session={session} text={text} onChange={update} onShare={share} onCopyLink={copyLink} />
      </div>

      <BottomBar>
        <Button className="w-full" onClick={copyMessage}>
          <Copy size={20} aria-hidden /> 카톡으로 보낼 문구 복사
        </Button>
      </BottomBar>
    </Page>
  );
}

function RoundingCard({
  session,
  totalDiff,
  droppedCount,
  onChange,
}: {
  session: Session;
  totalDiff: number;
  droppedCount: number;
  onChange: (fn: (s: Session) => Session) => void;
}) {
  const id = useId();
  const { unit, mode } = session.rounding;
  const label = roundingLabel(session);

  return (
    <Card aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-lg font-bold">
        송금 금액 단위
      </h2>
      <fieldset className="mt-3">
        <legend className="sr-only">단위</legend>
        <div className="grid grid-cols-4 gap-1 rounded-2xl bg-field p-1">
          {ROUNDING_UNITS.map((u) => (
            <label key={u}>
              <input
                type="radio"
                name={`${id}-unit`}
                checked={unit === u}
                onChange={() => onChange((s) => ({ ...s, rounding: { ...s.rounding, unit: u } }))}
                className="peer sr-only"
              />
              <span className="tabular flex h-10 cursor-pointer items-center justify-center rounded-xl text-[15px] font-semibold text-muted transition peer-checked:bg-white peer-checked:text-ink peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                {formatNumber(u)}원
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {unit > 1 && (
        <fieldset className="mt-2">
          <legend className="sr-only">맞추는 방식</legend>
          <div className="flex gap-1.5">
            {ROUNDING_MODES.map((m) => (
              <label key={m.value}>
                <input
                  type="radio"
                  name={`${id}-mode`}
                  checked={mode === m.value}
                  onChange={() => onChange((s) => ({ ...s, rounding: { ...s.rounding, mode: m.value } }))}
                  className="peer sr-only"
                />
                <span className="flex h-9 cursor-pointer items-center rounded-full border border-line px-3.5 text-sm font-medium text-sub transition peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                  {m.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <p className="mt-3 text-sm leading-relaxed text-sub" aria-live="polite">
        {!label ? (
          "1원 단위까지 정확하게 계산했어요. 남거나 모자라는 돈이 없어요."
        ) : (
          <>
            송금액을 {label}했어요.{" "}
            {totalDiff === 0
              ? "반올림 차이 없이 딱 맞아요."
              : totalDiff > 0
                ? `그래서 받는 사람이 원래보다 총 ${formatWon(totalDiff)} 더 받아요.`
                : `그래서 받는 사람이 원래보다 총 ${formatWon(-totalDiff)} 덜 받아요 (그만큼은 받는 사람이 부담).`}
            {droppedCount > 0 && ` ${formatNumber(unit)}원보다 작은 송금 ${droppedCount}건은 생략했어요.`}
          </>
        )}
      </p>
    </Card>
  );
}

function ShareCard({
  session,
  text,
  onChange,
  onShare,
  onCopyLink,
}: {
  session: Session;
  text: string;
  onChange: (fn: (s: Session) => Session) => void;
  onShare: () => void;
  onCopyLink: () => void;
}) {
  const id = useId();
  return (
    <Card aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-lg font-bold">
        공유하기
      </h2>
      <label htmlFor={`${id}-account`} className="mt-3 mb-2 block text-sm font-semibold text-sub">
        받을 계좌 <span className="font-normal text-muted">(선택)</span>
      </label>
      <input
        id={`${id}-account`}
        value={session.account}
        maxLength={80}
        onChange={(e) => {
          const account = e.target.value;
          onChange((s) => ({ ...s, account }));
        }}
        placeholder="예: 카카오뱅크 3333-01-1234567 김민수"
        autoComplete="off"
        className="h-12 w-full rounded-2xl bg-field px-4 text-[16px] outline-none ring-2 ring-transparent transition placeholder:text-muted focus:bg-white focus:ring-brand-bright"
      />
      <p className="mt-1.5 text-[13px] text-muted">공유 문구와 공유 링크에 함께 들어가요.</p>

      <label className="mt-4 flex cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={session.includeItemsInShare}
          onChange={(e) => {
            const includeItemsInShare = e.target.checked;
            onChange((s) => ({ ...s, includeItemsInShare }));
          }}
          className="size-5 accent-[#1b64da]"
        />
        <span className="text-[15px]">문구에 지출 내역도 넣기</span>
      </label>

      <details className="group mt-4 rounded-2xl bg-field">
        <summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl px-4 py-3 text-[15px] font-semibold text-sub focus-visible:outline-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
          보낼 문구 미리보기
          <ChevronDown size={18} className="transition group-open:rotate-180" aria-hidden />
        </summary>
        <pre className="max-h-80 overflow-auto px-4 pb-4 font-sans text-[14px] leading-relaxed whitespace-pre-wrap text-ink select-all">
          {text}
        </pre>
      </details>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="ghost" size="md" onClick={onShare}>
          <Share2 size={18} aria-hidden /> 공유하기
        </Button>
        <Button variant="ghost" size="md" onClick={onCopyLink}>
          <Link2 size={18} aria-hidden /> 링크 복사
        </Button>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        링크에는 정산 내용이 담겨 있어서, 받은 사람이 열면 서버 없이 그대로 불러와져요.
      </p>
    </Card>
  );
}
