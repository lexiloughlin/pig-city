import { assertEquals } from "jsr:@std/assert@1";
import { followUpMap, readSqlChatContext, sealSqlChatContext, withFollowUpMap } from "./sql-chat-context.ts";
import { type SqlChatPlan } from "./sql-chat-planner.ts";

Deno.test("map-only follow-ups recognize saved maps without overriding complete questions", () => {
  assertEquals(followUpMap("What about Job City?"), "city");
  assertEquals(followUpMap("And in Home Town?"), "home");
  assertEquals(followUpMap("How about the park!"), "park");
  assertEquals(followUpMap("Squealtopia"), "park");
  assertEquals(followUpMap("How many pigs live in Job City?"), undefined);
  assertEquals(followUpMap("What about hay in Job City?"), undefined);
});

Deno.test("map-only follow-ups preserve a ranking, a count, or a named lookup", () => {
  assertEquals(withFollowUpMap(undefined, "city"), null);
  assertEquals(withFollowUpMap({ report: "resident_rankings", metric: "food", direction: "asc", map: "home", limit: 3 }, "city"),
    { report: "resident_rankings", metric: "food", direction: "asc", map: "city", limit: 3 });
  assertEquals(withFollowUpMap({ report: "resident_count", map: "home" }, "city"),
    { report: "resident_count", map: "city" });
  assertEquals(withFollowUpMap({ report: "overview", limit: 1, fields: ["resident_count"] }, "city"),
    { report: "resident_count", map: "city" });
  assertEquals(withFollowUpMap({ report: "resident_needs", limit: 5, fields: [] }, "park"),
    { report: "resident_search", map: "park", limit: 5 });
  assertEquals(withFollowUpMap({ report: "resident_search", name: "Mochi", limit: 25 }, "home"),
    { report: "resident_search", name: "Mochi", map: "home", limit: 25 });
  assertEquals(withFollowUpMap({ report: "resources", limit: 25, fields: ["hay"] }, "city"), null);
  assertEquals(withFollowUpMap({ report: "overview", limit: 1, fields: ["resident_count", "average_health"] }, "city"), null);
});

Deno.test("remembered intent is validated and signed for one caller and town", async () => {
  const data = new TextEncoder().encode("in-memory test key");
  const key = await crypto.subtle.importKey("raw", data, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  const scope = { userId: "caller", townId: "home-save" };
  const plan: SqlChatPlan = { report: "resident_rankings", metric: "food", direction: "asc", map: "home", limit: 3 };
  const context = await sealSqlChatContext(key, scope, plan);
  assertEquals(await readSqlChatContext(key, scope, JSON.parse(JSON.stringify(context))), plan);
  assertEquals(await readSqlChatContext(key, { ...scope, userId: "another-caller" }, context), null);
  assertEquals(await readSqlChatContext(key, { ...scope, townId: "different-town" }, context), null);
  assertEquals(await readSqlChatContext(key, scope, { ...context, plan: { ...plan, limit: 4 } }), null);
  assertEquals(await readSqlChatContext(key, scope, { ...context, plan: { ...plan, metric: "coins" } }), null);
  assertEquals(await readSqlChatContext(key, scope, { ...context, rows: [] }), null);
  assertEquals(await readSqlChatContext(key, scope, { ...context, signature: "x" }), null);
  assertEquals(await readSqlChatContext(key, scope, null), null);
  const overview = await sealSqlChatContext(key, scope, { report: "overview", limit: 25, fields: [] });
  assertEquals(await readSqlChatContext(key, scope, overview), { report: "overview", limit: 1, fields: [] });
});
