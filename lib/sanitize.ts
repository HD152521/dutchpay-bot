import {
  MAX_AMOUNT,
  MAX_NAME_LENGTH,
  MAX_TITLE_LENGTH,
  ROUNDING_UNITS,
  type Expense,
  type Person,
  type RoundingMode,
  type RoundingOption,
  type RoundingUnit,
  type Session,
} from "./types";

type Unknown = Record<string, unknown>;

const isObj = (v: unknown): v is Unknown =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number, fallback = ""): string =>
  typeof v === "string" ? v.slice(0, max) : fallback;
const int = (v: unknown, max = MAX_AMOUNT): number =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(0, Math.round(v)))
    : 0;

export function sanitizeRounding(v: unknown): RoundingOption {
  const o = isObj(v) ? v : {};
  const unit = ROUNDING_UNITS.includes(o.unit as RoundingUnit)
    ? (o.unit as RoundingUnit)
    : 1;
  const mode: RoundingMode =
    o.mode === "ceil" || o.mode === "floor" ? o.mode : "round";
  return { unit, mode };
}

function sanitizePerson(v: unknown): Person | null {
  if (!isObj(v)) return null;
  const id = str(v.id, 40);
  const name = str(v.name, MAX_NAME_LENGTH).trim();
  if (!id || !name) return null;
  return { id, name };
}

function sanitizeExpense(v: unknown): Expense | null {
  if (!isObj(v)) return null;
  const id = str(v.id, 40);
  if (!id) return null;
  const customShares: Record<string, number> = {};
  if (isObj(v.customShares)) {
    for (const [k, val] of Object.entries(v.customShares)) {
      customShares[k.slice(0, 40)] = int(val);
    }
  }
  return {
    id,
    title: str(v.title, MAX_TITLE_LENGTH),
    amount: int(v.amount),
    payerId: str(v.payerId, 40),
    participantIds: Array.isArray(v.participantIds)
      ? v.participantIds.filter((x): x is string => typeof x === "string")
      : [],
    splitMode: v.splitMode === "custom" ? "custom" : "equal",
    customShares,
  };
}

/** 저장소/링크에서 읽은 알 수 없는 값을 안전한 Session으로 바꿉니다. */
export function sanitizeSession(v: unknown): Session | null {
  if (!isObj(v)) return null;
  const id = str(v.id, 40);
  if (!id) return null;
  const seen = new Set<string>();
  const people: Person[] = [];
  if (Array.isArray(v.people)) {
    for (const p of v.people) {
      const person = sanitizePerson(p);
      if (person && !seen.has(person.id)) {
        seen.add(person.id);
        people.push(person);
      }
    }
  }
  const expenses: Expense[] = Array.isArray(v.expenses)
    ? v.expenses.map(sanitizeExpense).filter((e): e is Expense => e !== null)
    : [];
  const now = typeof v.updatedAt === "number" ? v.updatedAt : 0;
  return {
    id,
    title: str(v.title, MAX_TITLE_LENGTH).trim() || "이름 없는 정산",
    createdAt: typeof v.createdAt === "number" ? v.createdAt : now,
    updatedAt: now,
    people,
    expenses,
    rounding: sanitizeRounding(v.rounding),
    account: str(v.account, 80),
    doneTransfers: Array.isArray(v.doneTransfers)
      ? v.doneTransfers.filter((x): x is string => typeof x === "string")
      : [],
    includeItemsInShare: v.includeItemsInShare !== false,
    importKey: typeof v.importKey === "string" ? v.importKey : undefined,
  };
}
