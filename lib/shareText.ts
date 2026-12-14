import { formatNumber, formatWon } from "./format";
import { transferKey, type Settlement } from "./settle";
import { ROUNDING_MODES, type Session } from "./types";

export function roundingLabel(session: Session): string | null {
  if (session.rounding.unit === 1) return null;
  const mode = ROUNDING_MODES.find((m) => m.value === session.rounding.mode);
  return `${formatNumber(session.rounding.unit)}원 단위 ${mode?.label ?? "반올림"}`;
}

/** 카카오톡에 붙여넣기 좋은 정산 안내 문구 */
export function buildShareText(session: Session, result: Settlement): string {
  const name = new Map(session.people.map((p) => [p.id, p.name]));
  const lines: string[] = [];
  const valid = new Set(result.validExpenseIds);
  const expenses = session.expenses.filter((e) => valid.has(e.id));

  lines.push(`💸 [${session.title}] 정산 결과`);
  lines.push("");
  lines.push(`총 ${formatWon(result.total)} · ${session.people.length}명`);

  if (session.includeItemsInShare && expenses.length > 0) {
    lines.push("");
    lines.push("🧾 지출 내역");
    for (const e of expenses) {
      const count = e.participantIds.filter((id) => name.has(id)).length;
      const who = count === session.people.length ? "모두" : `${count}명`;
      lines.push(
        `· ${e.title || "지출"} ${formatWon(e.amount)} (${name.get(e.payerId)} 결제, ${who})`,
      );
    }
  }

  lines.push("");
  const transfers = result.rounding.transfers;
  if (transfers.length === 0) {
    lines.push("✨ 주고받을 돈이 없어요. 모두 딱 맞게 냈어요!");
  } else {
    lines.push("💰 이렇게 보내주세요");
    const done = new Set(session.doneTransfers);
    for (const t of transfers) {
      const check = done.has(transferKey(t)) ? " ✅" : "";
      lines.push(`${name.get(t.from)} → ${name.get(t.to)} ${formatWon(t.amount)}${check}`);
    }
  }

  const rounding = roundingLabel(session);
  if (rounding && transfers.length > 0) {
    lines.push(`(${rounding} 적용)`);
  }

  if (session.account.trim()) {
    lines.push("");
    lines.push(`🏦 받을 계좌: ${session.account.trim()}`);
  }

  lines.push("");
  lines.push("N빵 정산기로 계산했어요 🙌");
  return lines.join("\n");
}
