import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  type RememberedSqlReport, readSqlChatHistory, sealSqlChatContext, sealSqlChatHistory, SQL_CHAT_MEMORY_LIMIT,
} from "./sql-chat-context.ts";
import { mayReferToPreviousReports, resolveSqlChatReference } from "./sql-chat-reference.ts";

const saved: RememberedSqlReport[] = [
  { turn: 1, plan: { report: "resident_count", map: "home" } },
  { turn: 2, plan: { report: "resident_rankings", metric: "food", direction: "asc", map: "home", limit: 3 } },
  { turn: 3, plan: { report: "resident_search", map: "home", name: "Mochi", limit: 25 } },
  { turn: 4, plan: { report: "resources", limit: 25, fields: ["coins"] } },
];

Deno.test("topic and ordinal references use an earlier report while a bare map follows the latest", () => {
  assertEquals(resolveSqlChatReference("Go back to the resident count. What about Job City?", saved),
    { kind: "plan", plan: { report: "resident_count", map: "city" } });
  assertEquals(resolveSqlChatReference("Back to the hunger ranking, but for Job City.", saved),
    { kind: "plan", plan: { report: "resident_rankings", metric: "food", direction: "asc", map: "city", limit: 3 } });
  assertEquals(resolveSqlChatReference("What about Job City for my second question?", saved),
    { kind: "plan", plan: { report: "resident_rankings", metric: "food", direction: "asc", map: "city", limit: 3 } });
  assertEquals(resolveSqlChatReference("Go back two reports ago, but in Job City.", saved),
    { kind: "plan", plan: { report: "resident_search", name: "Mochi", map: "city", limit: 25 } });
  assertEquals(resolveSqlChatReference("What about Job City?", saved.slice(0, 2)),
    { kind: "plan", plan: { report: "resident_rankings", metric: "food", direction: "asc", map: "city", limit: 3 } });
  assertEquals(resolveSqlChatReference("How many pigs are in Job City?", saved), { kind: "model" });
  assertEquals(resolveSqlChatReference("Use report 1 for Job City.", saved),
    { kind: "plan", plan: { report: "resident_count", map: "city" } });
});

Deno.test("ambiguous, evicted, and unavailable references ask for clarification", () => {
  const multiple: RememberedSqlReport[] = [...saved, {
    turn: 5, plan: { report: "resident_rankings", metric: "happiness", direction: "desc", map: "home", limit: 3 },
  }];
  assertEquals(resolveSqlChatReference("Back to the earlier ranking, but in Job City.", multiple), { kind: "clarify" });
  assertEquals(resolveSqlChatReference("My first report, but in Job City.", saved.slice(1)), { kind: "clarify" });
  assertEquals(resolveSqlChatReference("What about Job City?", saved), { kind: "clarify" });
  assertEquals(resolveSqlChatReference("Go back to my first report.", []), { kind: "clarify" });
});

Deno.test("the signed history rolls at six, rejects older-entry tampering and accepts legacy context", async () => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("temporary unit key"),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  const scope = { userId: "caller", townId: "town" };
  const plan = saved[0].plan;
  let history: RememberedSqlReport[] = [];
  for (let i = 0; i < SQL_CHAT_MEMORY_LIMIT + 1; i++) {
    const context = await sealSqlChatHistory(key, scope, history, plan);
    const read = await readSqlChatHistory(key, scope, JSON.parse(JSON.stringify(context)));
    assert(read);
    history = read;
  }
  assertEquals(history.map(entry => entry.turn), [2, 3, 4, 5, 6, 7]);
  const context = await sealSqlChatHistory(key, scope, history, plan);
  const altered = { ...context, reports: context.reports.map((entry, i) =>
    i === 0 ? { ...entry, plan: { report: "resident_count", map: "city" } } : entry) };
  assertEquals(await readSqlChatHistory(key, scope, altered), null);
  assertEquals(await readSqlChatHistory(key, { ...scope, userId: "other" }, context), null);
  assertEquals(await readSqlChatHistory(key, { ...scope, townId: "other" }, context), null);
  const legacy = await sealSqlChatContext(key, scope, plan);
  assertEquals(await readSqlChatHistory(key, scope, legacy), [{ turn: 1, plan }]);
});


Deno.test("complete new questions stay independent from the remembered report choices", () => {
  assertEquals(mayReferToPreviousReports("How much hay is left?"), false);
  assertEquals(mayReferToPreviousReports("How many pigs are in Job City?"), false);
  assertEquals(mayReferToPreviousReports("What about their water levels?"), true);
  assertEquals(mayReferToPreviousReports("Show five instead."), true);
});
