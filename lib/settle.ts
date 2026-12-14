/**
 * N빵 정산 알고리즘 (순수 함수 모음)
 *
 * - 모든 금액은 원 단위 정수로 다룹니다. 소수점 계산을 하지 않기 때문에
 *   1원도 사라지거나 생기지 않습니다.
 * - 이 파일은 Node에서 바로 테스트할 수 있도록 런타임 import 없이 작성합니다.
 */
import type {
  Expense,
  Person,
  RoundingMode,
  RoundingOption,
  RoundingUnit,
} from "./types";

export type ExpenseIssueCode =
  | "amount"
  | "payer"
  | "participants"
  | "custom-sum";

export interface ExpenseIssue {
  code: ExpenseIssueCode;
  message: string;
}

export interface BalanceRow {
  personId: string;
  /** 실제로 결제한 금액 */
  paid: number;
  /** 본인이 부담해야 할 금액 */
  spent: number;
  /** paid - spent (양수면 받을 돈, 음수면 보낼 돈) */
  net: number;
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

export interface RoundedTransfer extends Transfer {
  /** 반올림 전 정확한 금액 */
  exact: number;
  /** amount - exact */
  diff: number;
}

export interface RoundingSummary {
  transfers: RoundedTransfer[];
  /** 반올림으로 생긴 차이의 합 (양수면 받는 쪽이 더 받음) */
  totalDiff: number;
  /** 반올림 결과 0원이 되어 생략된 송금 */
  dropped: Transfer[];
}

export interface Settlement {
  total: number;
  rows: BalanceRow[];
  validExpenseIds: string[];
  invalidExpenseIds: string[];
  /** 정확한 금액 기준 최소 송금 목록 */
  exactTransfers: Transfer[];
  rounding: RoundingSummary;
}

/** 지출 하나의 입력 오류를 찾습니다. 문제가 없으면 null. */
export function validateExpense(
  expense: Expense,
  personIds: ReadonlySet<string>,
): ExpenseIssue | null {
  if (!Number.isInteger(expense.amount) || expense.amount <= 0) {
    return { code: "amount", message: "금액을 1원 이상 입력해주세요" };
  }
  if (!personIds.has(expense.payerId)) {
    return { code: "payer", message: "낸 사람을 선택해주세요" };
  }
  const participants = expense.participantIds.filter((id) =>
    personIds.has(id),
  );
  if (participants.length === 0) {
    return { code: "participants", message: "참여한 사람을 1명 이상 골라주세요" };
  }
  if (expense.splitMode === "custom") {
    let sum = 0;
    for (const id of participants) {
      const v = expense.customShares[id] ?? 0;
      if (!Number.isInteger(v) || v < 0) {
        return { code: "custom-sum", message: "금액은 0원 이상 정수여야 해요" };
      }
      sum += v;
    }
    if (sum !== expense.amount) {
      const gap = expense.amount - sum;
      return {
        code: "custom-sum",
        message:
          gap > 0
            ? `${gap.toLocaleString("ko-KR")}원이 덜 나눠졌어요`
            : `${(-gap).toLocaleString("ko-KR")}원이 더 나눠졌어요`,
      };
    }
  }
  return null;
}

/**
 * 지출 하나를 참여자별 부담액으로 나눕니다.
 *
 * 균등 분할에서 나누어 떨어지지 않는 나머지(최대 n-1원)는
 * - 낸 사람이 참여자라면 낸 사람이 모두 부담하고,
 * - 아니라면 참여자 순서대로 앞사람부터 1원씩 더 부담합니다.
 * 따라서 부담액의 합은 언제나 정확히 지출 금액과 같습니다.
 */
export function splitExpense(
  expense: Expense,
  personOrder: readonly string[],
): Map<string, number> {
  const included = new Set(expense.participantIds);
  const participants = personOrder.filter((id) => included.has(id));
  const shares = new Map<string, number>();
  if (participants.length === 0) return shares;

  if (expense.splitMode === "custom") {
    for (const id of participants) {
      shares.set(id, expense.customShares[id] ?? 0);
    }
    return shares;
  }

  const n = participants.length;
  const base = Math.floor(expense.amount / n);
  const remainder = expense.amount - base * n;
  for (const id of participants) shares.set(id, base);

  if (remainder > 0) {
    if (included.has(expense.payerId) && shares.has(expense.payerId)) {
      shares.set(expense.payerId, base + remainder);
    } else {
      for (let i = 0; i < remainder; i++) {
        const id = participants[i];
        shares.set(id, (shares.get(id) ?? 0) + 1);
      }
    }
  }
  return shares;
}

/** 사람별 낸 돈 / 쓴 돈 / 차액을 계산합니다. */
export function computeBalances(
  people: readonly Person[],
  expenses: readonly Expense[],
): {
  rows: BalanceRow[];
  total: number;
  validExpenseIds: string[];
  invalidExpenseIds: string[];
} {
  const order = people.map((p) => p.id);
  const ids = new Set(order);
  const paid = new Map<string, number>(order.map((id) => [id, 0]));
  const spent = new Map<string, number>(order.map((id) => [id, 0]));
  const validExpenseIds: string[] = [];
  const invalidExpenseIds: string[] = [];
  let total = 0;

  for (const expense of expenses) {
    if (validateExpense(expense, ids)) {
      invalidExpenseIds.push(expense.id);
      continue;
    }
    validExpenseIds.push(expense.id);
    total += expense.amount;
    paid.set(expense.payerId, (paid.get(expense.payerId) ?? 0) + expense.amount);
    for (const [id, share] of splitExpense(expense, order)) {
      spent.set(id, (spent.get(id) ?? 0) + share);
    }
  }

  const rows = order.map((personId) => {
    const p = paid.get(personId) ?? 0;
    const s = spent.get(personId) ?? 0;
    return { personId, paid: p, spent: s, net: p - s };
  });
  return { rows, total, validExpenseIds, invalidExpenseIds };
}

/**
 * 송금 횟수를 줄이는 탐욕 매칭.
 * 가장 많이 받아야 하는 사람과 가장 많이 보내야 하는 사람을 반복해서 연결합니다.
 * 금액이 같으면 먼저 추가된 사람이 우선이라 결과가 항상 같습니다.
 * 송금 횟수는 최대 (사람 수 - 1)회입니다.
 */
export function minimizeTransfers(rows: readonly BalanceRow[]): Transfer[] {
  const creditors = rows
    .map((r, index) => ({ id: r.personId, amount: r.net, index }))
    .filter((r) => r.amount > 0);
  const debtors = rows
    .map((r, index) => ({ id: r.personId, amount: -r.net, index }))
    .filter((r) => r.amount > 0);

  const pickMax = (list: { amount: number; index: number }[]) => {
    let best = -1;
    for (let i = 0; i < list.length; i++) {
      if (list[i].amount <= 0) continue;
      if (
        best === -1 ||
        list[i].amount > list[best].amount ||
        (list[i].amount === list[best].amount &&
          list[i].index < list[best].index)
      ) {
        best = i;
      }
    }
    return best;
  };

  const transfers: Transfer[] = [];
  // 안전장치: 이론상 최대 반복 횟수는 사람 수
  for (let guard = 0; guard < rows.length * 2 + 2; guard++) {
    const c = pickMax(creditors);
    const d = pickMax(debtors);
    if (c === -1 || d === -1) break;
    const amount = Math.min(creditors[c].amount, debtors[d].amount);
    transfers.push({ from: debtors[d].id, to: creditors[c].id, amount });
    creditors[c].amount -= amount;
    debtors[d].amount -= amount;
  }
  return transfers;
}

export function roundToUnit(
  value: number,
  unit: RoundingUnit,
  mode: RoundingMode,
): number {
  if (unit === 1) return value;
  const q = value / unit;
  const r = mode === "ceil" ? Math.ceil(q) : mode === "floor" ? Math.floor(q) : Math.round(q);
  return r * unit;
}

/**
 * 송금 금액을 원하는 단위로 맞춥니다.
 * 반올림 결과 0원이 되는 송금은 생략하고 dropped에 담습니다.
 */
export function applyRounding(
  transfers: readonly Transfer[],
  option: RoundingOption,
): RoundingSummary {
  const result: RoundedTransfer[] = [];
  const dropped: Transfer[] = [];
  let totalDiff = 0;
  for (const t of transfers) {
    const amount = roundToUnit(t.amount, option.unit, option.mode);
    if (amount <= 0) {
      dropped.push(t);
      totalDiff -= t.amount;
      continue;
    }
    const diff = amount - t.amount;
    totalDiff += diff;
    result.push({ ...t, amount, exact: t.amount, diff });
  }
  return { transfers: result, totalDiff, dropped };
}

export function settle(
  people: readonly Person[],
  expenses: readonly Expense[],
  rounding: RoundingOption,
): Settlement {
  const balances = computeBalances(people, expenses);
  const exactTransfers = minimizeTransfers(balances.rows);
  return {
    ...balances,
    exactTransfers,
    rounding: applyRounding(exactTransfers, rounding),
  };
}

/** 송금 완료 체크용 키. 금액이 바뀌면 키도 바뀌어 체크가 풀립니다. */
export function transferKey(t: Transfer): string {
  return `${t.from}>${t.to}:${t.amount}`;
}
