import LZString from "lz-string";
import { createId } from "./id";
import { sanitizeRounding, sanitizeSession } from "./sanitize";
import type { Session } from "./types";

export const SHARE_HASH_PREFIX = "#d=";
const PAYLOAD_VERSION = 1;

/**
 * 링크에 담는 압축 포맷 (사람은 인덱스로 참조)
 * [버전, 제목, 이름[], 지출[], [단위, 방식], 계좌]
 * 지출: [항목명, 금액, 결제자 인덱스, 참여자 인덱스[], 직접입력 금액[] | 0]
 */
type PackedExpense = [string, number, number, number[], number[] | 0];
type Packed = [number, string, string[], PackedExpense[], [number, string], string];

export function encodeSession(session: Session): string {
  const index = new Map(session.people.map((p, i) => [p.id, i]));
  const expenses: PackedExpense[] = session.expenses.map((e) => {
    const participants = e.participantIds
      .map((id) => index.get(id))
      .filter((i): i is number => i !== undefined)
      .sort((a, b) => a - b);
    return [
      e.title,
      e.amount,
      index.get(e.payerId) ?? -1,
      participants,
      e.splitMode === "custom"
        ? participants.map((i) => e.customShares[session.people[i].id] ?? 0)
        : 0,
    ];
  });
  const packed: Packed = [
    PAYLOAD_VERSION,
    session.title,
    session.people.map((p) => p.name),
    expenses,
    [session.rounding.unit, session.rounding.mode],
    session.account,
  ];
  return LZString.compressToEncodedURIComponent(JSON.stringify(packed));
}

export function buildShareUrl(session: Session): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}${SHARE_HASH_PREFIX}${encodeSession(session)}`;
}

/** 간단한 문자열 지문 (같은 링크를 두 번 열었을 때 중복 생성을 막는 용도) */
export function fingerprint(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 + c, 2246822519);
  }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
}

/** 이벤트/이펙트 안에서 호출하세요. 실패하면 null. */
export function decodeSession(payload: string): Session | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(payload);
    if (!json) return null;
    const packed: unknown = JSON.parse(json);
    if (!Array.isArray(packed) || packed[0] !== PAYLOAD_VERSION) return null;
    const [, title, names, expenses, rounding, account] = packed as Packed;
    if (!Array.isArray(names) || !Array.isArray(expenses)) return null;

    const people = names
      .filter((n): n is string => typeof n === "string")
      .map((name) => ({ id: createId(), name }));
    const ids = people.map((p) => p.id);
    const now = Date.now();

    const raw = {
      id: createId(),
      title,
      createdAt: now,
      updatedAt: now,
      people,
      expenses: expenses
        .filter((e): e is PackedExpense => Array.isArray(e))
        .map(([eTitle, amount, payer, participants, custom]) => {
          const participantIds = Array.isArray(participants)
            ? participants
                .filter((i) => Number.isInteger(i) && ids[i] !== undefined)
                .map((i) => ids[i])
            : [];
          const customShares: Record<string, number> = {};
          if (Array.isArray(custom)) {
            participantIds.forEach((id, k) => {
              customShares[id] = Number(custom[k]) || 0;
            });
          }
          return {
            id: createId(),
            title: eTitle,
            amount,
            payerId: ids[payer] ?? "",
            participantIds,
            splitMode: Array.isArray(custom) ? "custom" : "equal",
            customShares,
          };
        }),
      rounding: Array.isArray(rounding)
        ? sanitizeRounding({ unit: rounding[0], mode: rounding[1] })
        : undefined,
      account,
      doneTransfers: [],
      includeItemsInShare: true,
      importKey: fingerprint(payload),
    };
    const session = sanitizeSession(raw);
    if (!session || session.people.length === 0) return null;
    return session;
  } catch {
    return null;
  }
}
