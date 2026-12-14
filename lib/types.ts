export type SplitMode = "equal" | "custom";
export type RoundingUnit = 1 | 10 | 100 | 1000;
export type RoundingMode = "round" | "ceil" | "floor";

export interface Person {
  id: string;
  name: string;
}

export interface Expense {
  id: string;
  title: string;
  /** 원 단위 정수 */
  amount: number;
  payerId: string;
  participantIds: string[];
  splitMode: SplitMode;
  /** 직접 입력 모드에서 사람별 부담 금액 */
  customShares: Record<string, number>;
}

export interface RoundingOption {
  unit: RoundingUnit;
  mode: RoundingMode;
}

export interface Session {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  people: Person[];
  expenses: Expense[];
  rounding: RoundingOption;
  /** 정산 받을 계좌 (총무) */
  account: string;
  /** 송금 완료로 표시한 송금 키 목록 */
  doneTransfers: string[];
  includeItemsInShare: boolean;
  /** 공유 링크로 불러온 경우 원본 링크 지문 (중복 가져오기 방지) */
  importKey?: string;
}

export const ROUNDING_UNITS: RoundingUnit[] = [1, 10, 100, 1000];
export const ROUNDING_MODES: { value: RoundingMode; label: string }[] = [
  { value: "round", label: "반올림" },
  { value: "ceil", label: "올림" },
  { value: "floor", label: "버림" },
];

export const MAX_AMOUNT = 99_999_999_999;
export const MAX_NAME_LENGTH = 12;
export const MAX_TITLE_LENGTH = 30;
export const MAX_PEOPLE = 50;
