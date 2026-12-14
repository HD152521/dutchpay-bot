// 정산 알고리즘 단위 테스트 (Node 22.18+ 내장 TypeScript 타입 제거 기능 사용)
// 실행: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyRounding,
  computeBalances,
  minimizeTransfers,
  settle,
  splitExpense,
  validateExpense,
} from "../lib/settle.ts";

const people = (...names) => names.map((name) => ({ id: name, name }));
const exp = (id, amount, payerId, participantIds, extra = {}) => ({
  id,
  title: id,
  amount,
  payerId,
  participantIds,
  splitMode: "equal",
  customShares: {},
  ...extra,
});
const NO_ROUND = { unit: 1, mode: "round" };

function assertConsistent(ppl, expenses, result) {
  const { rows, total } = result;
  assert.equal(
    rows.reduce((s, r) => s + r.net, 0),
    0,
    "차액의 합은 0이어야 함",
  );
  assert.equal(
    rows.reduce((s, r) => s + r.spent, 0),
    total,
    "부담액 합 = 총 지출",
  );
  assert.equal(
    rows.reduce((s, r) => s + r.paid, 0),
    total,
    "결제액 합 = 총 지출",
  );
  // 송금을 적용하면 모든 사람의 차액이 0이 되어야 함
  const after = new Map(rows.map((r) => [r.personId, r.net]));
  for (const t of result.exactTransfers) {
    assert.ok(t.amount > 0, "송금액은 양수");
    after.set(t.from, after.get(t.from) + t.amount);
    after.set(t.to, after.get(t.to) - t.amount);
  }
  for (const [id, v] of after) assert.equal(v, 0, `${id} 정산 후 잔액 0`);
  assert.ok(
    result.exactTransfers.length <= Math.max(0, ppl.length - 1),
    "송금 횟수 ≤ n-1",
  );
}

test("3명이 10,000원 균등 분할: 나머지 1원은 낸 사람이 부담", () => {
  const ppl = people("A", "B", "C");
  const e = exp("e1", 10000, "A", ["A", "B", "C"]);
  const shares = splitExpense(e, ["A", "B", "C"]);
  assert.deepEqual(Object.fromEntries(shares), { A: 3334, B: 3333, C: 3333 });
  const r = settle(ppl, [e], NO_ROUND);
  assert.deepEqual(r.exactTransfers, [
    { from: "B", to: "A", amount: 3333 },
    { from: "C", to: "A", amount: 3333 },
  ]);
  assertConsistent(ppl, [e], r);
});

test("낸 사람이 참여하지 않으면 나머지는 앞사람부터 1원씩", () => {
  const e = exp("e1", 10001, "A", ["B", "C", "D"]);
  const shares = splitExpense(e, ["A", "B", "C", "D"]);
  assert.deepEqual(Object.fromEntries(shares), { B: 3334, C: 3334, D: 3333 });
  const ppl = people("A", "B", "C", "D");
  assertConsistent(ppl, [e], settle(ppl, [e], NO_ROUND));
});

test("술 안 마신 사람 제외", () => {
  const ppl = people("A", "B", "C");
  const expenses = [
    exp("고기", 30000, "A", ["A", "B", "C"]),
    exp("술", 20000, "B", ["A", "B"]),
  ];
  const r = settle(ppl, expenses, NO_ROUND);
  const byId = Object.fromEntries(r.rows.map((x) => [x.personId, x]));
  assert.deepEqual(byId.A, { personId: "A", paid: 30000, spent: 20000, net: 10000 });
  assert.deepEqual(byId.B, { personId: "B", paid: 20000, spent: 20000, net: 0 });
  assert.deepEqual(byId.C, { personId: "C", paid: 0, spent: 10000, net: -10000 });
  assert.deepEqual(r.exactTransfers, [{ from: "C", to: "A", amount: 10000 }]);
  assertConsistent(ppl, expenses, r);
});

test("직접 입력 분할과 합계 검증", () => {
  const ids = new Set(["A", "B", "C"]);
  const ok = exp("e", 50000, "A", ["A", "B", "C"], {
    splitMode: "custom",
    customShares: { A: 10000, B: 15000, C: 25000 },
  });
  assert.equal(validateExpense(ok, ids), null);
  const bad = { ...ok, id: "e2", customShares: { A: 10000, B: 15000, C: 20000 } };
  assert.equal(validateExpense(bad, ids).code, "custom-sum");

  const ppl = people("A", "B", "C");
  const r = settle(ppl, [ok, bad], NO_ROUND);
  assert.deepEqual(r.invalidExpenseIds, ["e2"]);
  assert.equal(r.total, 50000, "잘못된 지출은 정산에서 제외");
  assert.deepEqual(r.exactTransfers, [
    { from: "C", to: "A", amount: 25000 },
    { from: "B", to: "A", amount: 15000 },
  ]);
});

test("입력 오류: 금액 0, 참여자 없음, 없는 결제자", () => {
  const ids = new Set(["A", "B"]);
  assert.equal(validateExpense(exp("e", 0, "A", ["A"]), ids).code, "amount");
  assert.equal(validateExpense(exp("e", 100, "A", []), ids).code, "participants");
  assert.equal(validateExpense(exp("e", 100, "Z", ["A"]), ids).code, "payer");
  assert.equal(validateExpense(exp("e", 100, "A", ["Z"]), ids).code, "participants");
});

test("탐욕 매칭: 최대 채권자-최대 채무자 순", () => {
  const rows = [
    { personId: "A", paid: 0, spent: 0, net: 7000 },
    { personId: "B", paid: 0, spent: 0, net: 3000 },
    { personId: "C", paid: 0, spent: 0, net: -6000 },
    { personId: "D", paid: 0, spent: 0, net: -4000 },
  ];
  assert.deepEqual(minimizeTransfers(rows), [
    { from: "C", to: "A", amount: 6000 },
    { from: "D", to: "B", amount: 3000 },
    { from: "D", to: "A", amount: 1000 },
  ]);
});

test("반올림 단위: 100원 반올림 / 1000원 올림 / 0원 생략", () => {
  const transfers = [
    { from: "B", to: "A", amount: 3333 },
    { from: "C", to: "A", amount: 3350 },
    { from: "D", to: "A", amount: 40 },
  ];
  const r100 = applyRounding(transfers, { unit: 100, mode: "round" });
  assert.deepEqual(
    r100.transfers.map((t) => [t.amount, t.diff]),
    [
      [3300, -33],
      [3400, 50],
    ],
  );
  assert.deepEqual(r100.dropped, [{ from: "D", to: "A", amount: 40 }]);
  assert.equal(r100.totalDiff, -33 + 50 - 40);

  const ceil = applyRounding(transfers, { unit: 1000, mode: "ceil" });
  assert.deepEqual(ceil.transfers.map((t) => t.amount), [4000, 4000, 1000]);
  assert.equal(ceil.dropped.length, 0);

  const floor = applyRounding(transfers, { unit: 10, mode: "floor" });
  assert.deepEqual(floor.transfers.map((t) => t.amount), [3330, 3350, 40]);
  assert.equal(floor.totalDiff, -3);
});

test("무작위 케이스 1,000개: 1원도 사라지지 않음", () => {
  let seed = 42;
  const rand = (n) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % n;
  };
  for (let round = 0; round < 1000; round++) {
    const n = 2 + rand(9);
    const ppl = people(...Array.from({ length: n }, (_, i) => `P${i}`));
    const expenses = Array.from({ length: 1 + rand(6) }, (_, i) => {
      const participants = ppl
        .filter(() => rand(4) !== 0)
        .map((p) => p.id);
      return exp(
        `e${i}`,
        1 + rand(300000),
        ppl[rand(n)].id,
        participants.length ? participants : [ppl[0].id],
      );
    });
    const r = settle(ppl, expenses, NO_ROUND);
    assertConsistent(ppl, expenses, r);
    for (const e of expenses) {
      const shares = splitExpense(e, ppl.map((p) => p.id));
      const sum = [...shares.values()].reduce((a, b) => a + b, 0);
      assert.equal(sum, e.amount);
      const values = [...shares.values()];
      assert.ok(Math.max(...values) - Math.min(...values) < e.participantIds.length || values.length === 1);
    }
  }
});

test("computeBalances: 지출이 없으면 모두 0", () => {
  const { rows, total } = computeBalances(people("A", "B"), []);
  assert.equal(total, 0);
  assert.ok(rows.every((r) => r.net === 0));
});
