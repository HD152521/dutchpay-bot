import { defaultSessionTitle } from "./format";
import { createId } from "./id";
import { MAX_TITLE_LENGTH, type Expense, type Session } from "./types";

/** 이벤트 핸들러에서 호출하세요. */
export function newSession(title?: string): Session {
  const now = Date.now();
  return {
    id: createId(),
    title: title?.trim() || defaultSessionTitle(now),
    createdAt: now,
    updatedAt: now,
    people: [],
    expenses: [],
    rounding: { unit: 1, mode: "round" },
    account: "",
    doneTransfers: [],
    includeItemsInShare: true,
  };
}

export function duplicateSession(source: Session): Session {
  const now = Date.now();
  const suffix = " (복사본)";
  return {
    ...structuredClone(source),
    id: createId(),
    title: (source.title.slice(0, MAX_TITLE_LENGTH - suffix.length) + suffix).trim(),
    createdAt: now,
    updatedAt: now,
    doneTransfers: [],
    importKey: undefined,
  };
}

export function newExpense(session: Session): Expense {
  return {
    id: createId(),
    title: "",
    amount: 0,
    payerId: session.people[0]?.id ?? "",
    participantIds: session.people.map((p) => p.id),
    splitMode: "equal",
    customShares: {},
  };
}

export function sessionTotal(session: Session): number {
  return session.expenses.reduce((sum, e) => sum + (e.amount > 0 ? e.amount : 0), 0);
}
