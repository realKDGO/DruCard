/* Plain Node assertions so the suite needs no test framework. Run with `npm test`. */
import assert from "node:assert/strict";
import { randomInt, shuffle } from "../lib/random";
import { buildDeck, isPermutation, neighbourOf, sameOrder } from "../lib/deck";
import { eligiblePlayers, gameReducer, initialState, type Action } from "../lib/gameReducer";
import { sanitizeState } from "../lib/storage";
import { validateName } from "../lib/players";
import { eligibleQuestions, normalizeQuestion, qualityIssues, resolveQuestions } from "../lib/questions";
import { BUILT_IN_QUESTIONS } from "../data/questions";
import { LEVELS, SHUFFLE_ATTEMPTS } from "../config";
import type { GameState, TurnStatus } from "../types";

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed++; console.log("  ok  " + name); };

// ---------------------------------------------------------------- randomness
test("randomInt rejects the biased tail (no modulo bias)", () => {
  const seq = [4294967295, 4294967295, 5]; // max=3 → limit is 4294967295, so the first two must be rejected
  let calls = 0;
  const v = randomInt(3, () => seq[calls++]);
  assert.equal(calls, 3);
  assert.equal(v, 5 % 3);
});

test("randomInt is uniform (crypto source, 5 buckets)", () => {
  const n = 100000, counts = [0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) counts[randomInt(5)]++;
  for (const c of counts) assert.ok(Math.abs(c - n / 5) < n * 0.01, `bucket ${c} too far from ${n / 5}`);
});

test("randomInt validates input", () => {
  assert.throws(() => randomInt(0));
  assert.throws(() => randomInt(1.5));
  assert.equal(randomInt(1), 0);
});

test("shuffle keeps every item exactly once and does not mutate input", () => {
  const src = Array.from({ length: 100 }, (_, i) => i), copy = src.slice();
  const out = shuffle(src);
  assert.deepEqual(src, copy);
  assert.deepEqual([...out].sort((a, b) => a - b), src);
});

test("shuffle is uniform over all 6 permutations of 3 items", () => {
  const n = 120000, counts = new Map<string, number>();
  for (let i = 0; i < n; i++) { const k = shuffle([1, 2, 3]).join(""); counts.set(k, (counts.get(k) ?? 0) + 1); }
  assert.equal(counts.size, 6);
  for (const c of counts.values()) assert.ok(Math.abs(c - n / 6) < n * 0.012, `permutation count ${c}`);
});

test("player draw is uniform and has no list-order pattern", () => {
  const n = 80000, counts = [0, 0, 0, 0], p = [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }, { id: "d", name: "D" }];
  let sequential = 0, prev = -1;
  for (let i = 0; i < n; i++) { const k = randomInt(p.length); counts[k]++; if (prev >= 0 && k === (prev + 1) % 4) sequential++; prev = k; }
  for (const c of counts) assert.ok(Math.abs(c - n / 4) < n * 0.012);
  assert.ok(Math.abs(sequential / n - 0.25) < 0.012, "next pick should follow list order only ~25% of the time");
});

// ---------------------------------------------------------------- content
test("built-in deck: 52 unique questions per level, stable ids", () => {
  assert.equal(new Set(BUILT_IN_QUESTIONS.map((q) => q.id)).size, BUILT_IN_QUESTIONS.length);
  for (const l of LEVELS) assert.equal(BUILT_IN_QUESTIONS.filter((q) => q.level === l).length, 52);
  for (const q of BUILT_IN_QUESTIONS) assert.deepEqual(normalizeQuestion(q), q, `invalid built-in ${q.id}`);
});

test("built-in deck passes content quality checks and uses only the five conditions", () => {
  assert.deepEqual(qualityIssues(BUILT_IN_QUESTIONS), []);
  const conds = new Set(BUILT_IN_QUESTIONS.map((q) => q.condition));
  assert.deepEqual([...conds].sort(), ["comparison", "group", "majority", "solo", "wildcard"]);
  const text = JSON.stringify(BUILT_IN_QUESTIONS);
  assert.ok(!/pointed|predict/i.test(text));
});

test("every level has all five conditions", () => {
  for (const l of LEVELS) for (const c of ["solo", "group", "comparison", "majority", "wildcard"])
    assert.ok(BUILT_IN_QUESTIONS.some((q) => q.level === l && q.condition === c), `${l}/${c}`);
});

test("resolveQuestions layers remote, edits, deletions and custom cards", () => {
  const [a, b, c] = BUILT_IN_QUESTIONS;
  const edited = { ...a, question: "Edited wording for this card?" };
  const out = resolveQuestions(BUILT_IN_QUESTIONS.slice(0, 3), [{ ...b, enabled: false }], {
    custom: [{ id: "c_1", question: "A custom question here?", level: "exposed", condition: "solo", enabled: true }],
    edits: { [a.id]: edited }, deleted: [c.id],
  });
  assert.equal(out.length, 3);
  assert.equal(out.find((q) => q.id === a.id)?.question, edited.question);
  assert.equal(out.find((q) => q.id === b.id)?.enabled, false);
  assert.ok(!out.some((q) => q.id === c.id));
});

test("eligibleQuestions respects levels, enabled flag and admin config", () => {
  const all = BUILT_IN_QUESTIONS.map((q, i) => (i === 0 ? { ...q, enabled: false } : q));
  assert.equal(eligibleQuestions(all, ["unfiltered"]).length, 51);
  assert.equal(eligibleQuestions(all, ["unfiltered"], { levels: { unfiltered: false } }).length, 0);
  assert.ok(eligibleQuestions(all, [...LEVELS], { conditions: { wildcard: false } }).every((q) => q.condition !== "wildcard"));
  assert.equal(eligibleQuestions([], [...LEVELS]).length, 0);
});

// ---------------------------------------------------------------- players
test("player name validation", () => {
  const players = [{ id: "1", name: "Alex Kim" }];
  assert.ok(validateName("   ", players, 12));
  assert.ok(validateName("alex   KIM", players, 12), "duplicate ignoring case and spaces");
  assert.equal(validateName("alex kim", players, 12, "1"), null, "renaming to own name is fine");
  assert.ok(validateName("x".repeat(40), players, 12));
  assert.ok(validateName("Sam", players, 1), "max players");
  assert.equal(validateName("Sam", players, 12), null);
});

// ---------------------------------------------------------------- full game flow
const run = (state: GameState, ...actions: Action[]) => actions.reduce(gameReducer, state);
const setup = (n = 3): GameState => {
  let s = initialState();
  for (let i = 0; i < n; i++) s = gameReducer(s, { type: "ADD_PLAYER", id: `p${i}`, name: `Player ${i}`, max: 12 });
  return s;
};
const start = (s: GameState, count = 10): GameState => {
  const deck = buildDeck(BUILT_IN_QUESTIONS.slice(0, count));
  return gameReducer(s, { type: "START_GAME", sessionId: "s1", deck, levels: [...LEVELS], min: 2, max: 12 });
};

test("cannot start with too few players or an empty deck", () => {
  assert.equal(start(setup(1)).session, null);
  assert.equal(gameReducer(setup(3), { type: "START_GAME", sessionId: "x", deck: [], levels: [...LEVELS], min: 2, max: 12 }).session, null);
});

test("complete turn: pick → prep → 3 shuffles → reveal → flip → answered", () => {
  let s = start(setup());
  const sess0 = s.session!;
  assert.equal(sess0.turn.stage, "pick");
  assert.equal(gameReducer(s, { type: "GO_PREP" }), s, "prep before pick is rejected");
  s = gameReducer(s, { type: "PICK_PLAYER", playerId: "p1" });
  assert.equal(s.session!.turn.stage, "picked");
  assert.equal(gameReducer(s, { type: "PICK_PLAYER", playerId: "p2" }), s, "cannot pick twice in one turn");
  assert.equal(gameReducer(s, { type: "GO_REVEAL" }), s, "cannot reveal before prep");
  s = gameReducer(s, { type: "GO_PREP" });
  assert.equal(s.session!.turn.shufflesLeft, SHUFFLE_ATTEMPTS);

  let changed = 0;
  for (let i = 1; i <= 3; i++) {
    const before = s.session!.deck;
    s = gameReducer(s, { type: "SHUFFLE", deck: shuffle(before) });
    assert.equal(s.session!.turn.shufflesLeft, SHUFFLE_ATTEMPTS - i);
    assert.ok(isPermutation(before, s.session!.deck));
    if (!sameOrder(before, s.session!.deck)) changed++;
  }
  assert.ok(changed >= 2, "shuffling must actually reorder the deck");
  assert.equal(gameReducer(s, { type: "SHUFFLE", deck: shuffle(s.session!.deck) }), s, "4th shuffle rejected");

  s = gameReducer(s, { type: "GO_REVEAL" });
  const top = s.session!.deck[0];
  assert.equal(s.session!.turn.card, null, "question not exposed before the flip");
  assert.equal(gameReducer(s, { type: "RESOLVE", status: "answered", at: 1, entryId: "h" }), s, "cannot resolve before flip");
  s = gameReducer(s, { type: "FLIP" });
  assert.equal(s.session!.turn.card!.id, top.id, "revealed card is the top card");
  assert.equal(s.session!.deck.length, 9);
  assert.equal(gameReducer(s, { type: "FLIP" }), s, "cannot flip twice");

  s = gameReducer(s, { type: "RESOLVE", status: "answered", at: 123, entryId: "h1" });
  assert.equal(gameReducer(s, { type: "RESOLVE", status: "skipped", at: 124, entryId: "h2" }), s, "cannot resolve twice");
  assert.equal(s.history.length, 1);
  assert.deepEqual([s.history[0].turn, s.history[0].playerName, s.history[0].status, s.history[0].questionId], [1, "Player 1", "answered", top.id]);
  assert.equal(s.session!.turn.stage, "pick");
  assert.equal(s.session!.turn.playerId, null);
  assert.equal(s.session!.turnNo, 2);
});

test("shuffle rejects decks that lose or duplicate cards", () => {
  let s = run(start(setup()), { type: "PICK_PLAYER", playerId: "p0" }, { type: "GO_PREP" });
  const d = s.session!.deck;
  assert.equal(gameReducer(s, { type: "SHUFFLE", deck: d.slice(1) }), s);
  assert.equal(gameReducer(s, { type: "SHUFFLE", deck: [d[0], ...d.slice(0, -1)] }), s);
  assert.equal(gameReducer(s, { type: "SHUFFLE", deck: [{ ...d[0], id: "zzz" }, ...d.slice(1)] }), s);
});

test("whole deck: no question repeats, both statuses recorded, then completes and restarts", () => {
  let s = start(setup(), 8);
  const seen: string[] = [];
  for (let i = 0; i < 8; i++) {
    const status: TurnStatus = i % 2 ? "skipped" : "answered";
    s = run(s, { type: "PICK_PLAYER", playerId: `p${i % 3}` }, { type: "GO_PREP" }, { type: "GO_REVEAL" }, { type: "FLIP" });
    seen.push(s.session!.turn.card!.id);
    s = gameReducer(s, { type: "RESOLVE", status, at: i, entryId: `h${i}` });
  }
  assert.equal(new Set(seen).size, 8);
  assert.equal(s.session!.status, "completed");
  assert.equal(s.history.filter((h) => h.status === "skipped").length, 4);
  assert.equal(s.history.filter((h) => h.status === "answered").length, 4);
  assert.equal(gameReducer(s, { type: "PICK_PLAYER", playerId: "p0" }), s, "no picks once completed");

  const next = buildDeck(BUILT_IN_QUESTIONS.slice(0, 8));
  s = gameReducer(s, { type: "NEW_CYCLE", deck: next });
  assert.equal(s.session!.cycle, 2);
  assert.equal(s.session!.deck.length, 8);
  assert.equal(s.history.length, 8, "history survives a new cycle");
  assert.equal(s.session!.turnNo, 9);
});

test("majority votes are tracked, capped at player count and recorded", () => {
  const q = BUILT_IN_QUESTIONS.find((x) => x.condition === "majority")!;
  let s = start(setup(3), 1);
  s = gameReducer(s, { type: "START_GAME", sessionId: "m", deck: [q], levels: [...LEVELS], min: 2, max: 12 });
  s = run(s, { type: "PICK_PLAYER", playerId: "p0" }, { type: "GO_PREP" }, { type: "GO_REVEAL" }, { type: "FLIP" },
    { type: "VOTE", index: 0, delta: 1 }, { type: "VOTE", index: 0, delta: 1 }, { type: "VOTE", index: 1, delta: 1 });
  assert.equal(gameReducer(s, { type: "VOTE", index: 1, delta: 1 }), s, "more votes than players");
  assert.equal(gameReducer(s, { type: "VOTE", index: 1, delta: -1 }).session!.turn.votes[1], 0);
  s = gameReducer(s, { type: "RESOLVE", status: "answered", at: 1, entryId: "v" });
  assert.match(s.history[0].outcome ?? "", /2 – .* 1/);
});

test("avoidRepeat excludes only the last player; otherwise everyone is eligible", () => {
  const s = start(setup(3));
  const sess = { ...s.session!, lastPlayerId: "p1" };
  assert.deepEqual(eligiblePlayers(s.players, sess, true).map((p) => p.id), ["p0", "p2"]);
  assert.equal(eligiblePlayers(s.players, sess, false).length, 3);
  assert.equal(eligiblePlayers(s.players.slice(0, 1), { ...sess, lastPlayerId: "p0" }, true).length, 1);
  const blocked = gameReducer({ ...s, session: sess, settings: { ...s.settings, avoidRepeat: true } }, { type: "PICK_PLAYER", playerId: "p1" });
  assert.equal(blocked.session!.turn.stage, "pick");
});

test("players are locked during a game; reorder works before it", () => {
  let s = setup(3);
  s = gameReducer(s, { type: "MOVE_PLAYER", from: 0, to: 2 });
  assert.deepEqual(s.players.map((p) => p.id), ["p1", "p2", "p0"]);
  assert.equal(gameReducer(s, { type: "ADD_PLAYER", id: "dup", name: "player 1", max: 12 }), s);
  const g = start(s);
  assert.equal(gameReducer(g, { type: "REMOVE_PLAYER", id: "p0" }), g);
  assert.equal(neighbourOf(s.players, "p0")!.id, "p1", "wraps around the seating order");
  assert.equal(neighbourOf(s.players.slice(0, 1), "p1"), null);
});

test("settings keep at least one level", () => {
  const s = initialState();
  assert.equal(gameReducer(s, { type: "SET_SETTINGS", patch: { levels: [] } }), s);
  assert.deepEqual(gameReducer(s, { type: "SET_SETTINGS", patch: { levels: ["no-filter", "unfiltered"] } }).settings.levels, ["unfiltered", "no-filter"]);
});

test("local question edits: add, edit built-in, delete, restore", () => {
  const b = BUILT_IN_QUESTIONS[0];
  let s = initialState();
  s = gameReducer(s, { type: "ADD_CUSTOM", q: { id: "c_1", question: "What would you ban from birthdays?", level: "unfiltered", condition: "group", enabled: true } });
  s = gameReducer(s, { type: "UPDATE_QUESTION", q: { ...b, enabled: false } });
  s = gameReducer(s, { type: "DELETE_QUESTION", id: BUILT_IN_QUESTIONS[1].id });
  let all = resolveQuestions(BUILT_IN_QUESTIONS, [], s.local);
  assert.equal(all.length, BUILT_IN_QUESTIONS.length);
  assert.equal(all.find((q) => q.id === b.id)!.enabled, false);
  s = run(s, { type: "RESTORE_QUESTION", id: b.id }, { type: "RESTORE_QUESTION", id: BUILT_IN_QUESTIONS[1].id }, { type: "DELETE_QUESTION", id: "c_1" });
  all = resolveQuestions(BUILT_IN_QUESTIONS, [], s.local);
  assert.deepEqual(all, BUILT_IN_QUESTIONS);
  assert.equal(gameReducer(initialState(), { type: "ADD_CUSTOM", q: { id: "bad", question: "no", level: "x" as never, condition: "solo", enabled: true } }).local.custom.length, 0);
});

test("editing content never changes a running deck", () => {
  let s = start(setup());
  const before = s.session!.deck.map((q) => q.question);
  s = gameReducer(s, { type: "UPDATE_QUESTION", q: { ...BUILT_IN_QUESTIONS[0], question: "Completely different wording now?" } });
  assert.deepEqual(s.session!.deck.map((q) => q.question), before);
});

// ---------------------------------------------------------------- persistence
test("state survives a JSON round trip at every stage of a turn", () => {
  let s = start(setup());
  const check = () => assert.deepEqual(sanitizeState(JSON.parse(JSON.stringify({ v: 1, ...s }))), s);
  check();
  for (const a of [{ type: "PICK_PLAYER", playerId: "p2" }, { type: "GO_PREP" }, { type: "SHUFFLE", deck: shuffle(s.session!.deck) }, { type: "GO_REVEAL" }, { type: "FLIP" }] as Action[]) {
    s = gameReducer(s, a.type === "SHUFFLE" ? { type: "SHUFFLE", deck: shuffle(s.session!.deck) } : a);
    check();
  }
  s = gameReducer(s, { type: "RESOLVE", status: "skipped", at: 5, entryId: "h" });
  check();
});

test("corrupt or outdated storage falls back to safe defaults", () => {
  assert.deepEqual(sanitizeState(null), initialState());
  assert.deepEqual(sanitizeState("nope"), initialState());
  assert.deepEqual(sanitizeState({ v: 99, players: [1] }), initialState());
  const s = sanitizeState({
    v: 1,
    players: [{ id: "a", name: "  Ann  " }, { id: "b", name: "ann" }, { id: 5 }, null],
    settings: { sound: "yes", motion: "weird", levels: ["nope"] },
    session: { id: "s", status: "playing", deck: [{ id: "x" }, BUILT_IN_QUESTIONS[0]], turn: { stage: "reveal", playerId: "ghost", shufflesLeft: 99 } },
    history: [{ id: "h" }, "bad"],
  });
  assert.deepEqual(s.players, [{ id: "a", name: "Ann" }]);
  assert.deepEqual(s.settings, { sound: true, motion: "system", levels: [...LEVELS], avoidRepeat: false });
  assert.equal(s.session!.deck.length, 1);
  assert.equal(s.session!.turn.stage, "pick", "turn referencing a missing player is reset");
  assert.deepEqual(s.history, []);
});

console.log(`\n${passed} tests passed`);
