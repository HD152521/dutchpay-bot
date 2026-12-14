export function formatNumber(value: number): string {
  return value.toLocaleString("ko-KR");
}

export function formatWon(value: number): string {
  return `${formatNumber(value)}원`;
}

export function formatSignedWon(value: number): string {
  if (value === 0) return "0원";
  return `${value > 0 ? "+" : "−"}${formatNumber(Math.abs(value))}원`;
}

/** 123456 → "12만 3,456원" */
export function formatKoreanWon(value: number): string {
  if (value <= 0) return "0원";
  const eok = Math.floor(value / 100_000_000);
  const man = Math.floor((value % 100_000_000) / 10_000);
  const rest = value % 10_000;
  const parts: string[] = [];
  if (eok) parts.push(`${formatNumber(eok)}억`);
  if (man) parts.push(`${formatNumber(man)}만`);
  if (rest) parts.push(formatNumber(rest));
  return `${parts.join(" ")}원`;
}

/** 입력 문자열에서 숫자만 골라 정수로. 빈 값이면 0 */
export function parseDigits(input: string, maxDigits = 11): number {
  const digits = input.replace(/\D/g, "").replace(/^0+/, "").slice(0, maxDigits);
  return digits ? Number(digits) : 0;
}

export function formatDate(timestamp: number): string {
  const d = new Date(timestamp);
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
}

export function defaultSessionTitle(now: number): string {
  const d = new Date(now);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 모임`;
}

/** 한국어 조사 (이/가, 을/를 등) 선택 */
export function josa(word: string, withBatchim: string, without: string): string {
  const last = word.charCodeAt(word.length - 1);
  if (last >= 0xac00 && last <= 0xd7a3) {
    return (last - 0xac00) % 28 > 0 ? withBatchim : without;
  }
  return without;
}
