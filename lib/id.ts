/** 이벤트 핸들러 안에서만 호출하세요 (렌더 중 호출 금지). */
export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  }
  return (
    Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  ).slice(-12);
}
