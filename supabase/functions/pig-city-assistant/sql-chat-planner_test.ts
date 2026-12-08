import { assertEquals } from "jsr:@std/assert@1";
import { sqlChatSelectionFromResponse, summarizeSqlChat, validateSqlChatSelection } from "./sql-chat-planner.ts";

Deno.test("SQL Chat accepts only one correctly named, structured planner call", () => {
  const call = { type: "tool_use", name: "plan_report", input: { report: "residents", limit: 3 } };
  assertEquals(sqlChatSelectionFromResponse({ content: [call] }), { report: "residents", limit: 3, fields: [] });
  assertEquals(sqlChatSelectionFromResponse({ content: [call, call] }), null);
  assertEquals(sqlChatSelectionFromResponse({ content: [{ ...call, name: "read_table" }] }), null);
  assertEquals(sqlChatSelectionFromResponse({ content: [{ type: "text", text: "That may be available." }] }), null);
});

Deno.test("SQL Chat validates report fields, list caps, and explicit unsupported reasons", () => {
  assertEquals(validateSqlChatSelection({ report: "unsupported", reason: "history" }), { report: "unsupported", reason: "history" });
  assertEquals(validateSqlChatSelection({ report: "unsupported", reason: "invalid" }), null);
  assertEquals(validateSqlChatSelection({ report: "resident_needs" }), { report: "resident_needs", limit: 25, fields: [] });
  assertEquals(validateSqlChatSelection({ report: "residents", map: "home", limit: 2 }),
    { report: "resident_search", map: "home", limit: 2 });
  assertEquals(validateSqlChatSelection({ report: "residents", map: "another-town", limit: 2 }), null);
  assertEquals(validateSqlChatSelection({ report: "residents", limit: 26 }), null);
  assertEquals(validateSqlChatSelection({ report: "residents", limit: 2.5 }), null);
  assertEquals(validateSqlChatSelection({ report: "overview", fields: ["coins"] }), null);
  assertEquals(validateSqlChatSelection({ report: "resources", fields: ["hay", "hay"] }), null);
  assertEquals(validateSqlChatSelection({ report: "resident_needs", fields: ["average_health"] }), null);
  assertEquals(validateSqlChatSelection({ report: "arbitrary_sql", limit: 1 }), null);
  assertEquals(validateSqlChatSelection({ report: "resources", limit: 1, fields: ["hay", "water"] }),
    { report: "resources", limit: 25, fields: ["hay", "water"] });
  assertEquals(validateSqlChatSelection({ report: "overview", fields: ["resident_count"] }),
    { report: "overview", limit: 1, fields: ["resident_count"] });
});

Deno.test("SQL Chat grounds answers in the requested fields, preserves zero, and distinguishes missing values", () => {
  assertEquals(summarizeSqlChat({ report: "resources", limit: 25, fields: ["hay", "water", "veg"] }, [
    { resource: "coins", quantity: 47 }, { resource: "hay", quantity: 0 }, { resource: "water", quantity: 12 },
  ]), "Hay: 0. Water: 12. Vegetables balance is unavailable in this cloud save.");
  assertEquals(summarizeSqlChat({ report: "overview", limit: 1, fields: ["resident_count", "average_happiness", "average_health"] }, [
    { resident_count: 0, average_happiness: 78.125, average_health: null },
  ]), "Resident count: 0. Average happiness: 78.13 out of 100. Average health is unavailable in this cloud save.");
  assertEquals(summarizeSqlChat({ report: "overview", limit: 1, fields: ["saved_at"] }, [{ saved_at: "not a date" }]),
    "Last cloud save time is unavailable.");
  assertEquals(summarizeSqlChat({ report: "resources", limit: 25, fields: [] }, [{ resource: "hay", quantity: 0 }]), "");
});
