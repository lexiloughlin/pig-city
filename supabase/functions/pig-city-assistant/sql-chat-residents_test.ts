import { assert, assertEquals } from "jsr:@std/assert@1";
import { createClient } from "npm:@supabase/supabase-js@2";
import { readResidentReport, requestedRankingLimit, validateResidentQuery } from "./sql-chat-residents.ts";

const townId = "10000000-0000-4000-8000-000000000001";
const userId = "10000000-0000-4000-8000-000000000002";
const authorization = "Bearer test-user-token";

function query(value: unknown) {
  const plan = validateResidentQuery(value);
  assert(plan, "Expected a supported resident report");
  return plan;
}

function mockClient(report: (request: Request, params: URLSearchParams) => Response, ownsTown = true) {
  const requests: Request[] = [];
  const client = createClient("https://project.test", "sb_publishable_test", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      headers: { Authorization: authorization },
      fetch: (input, init) => {
        const request = new Request(input, init);
        requests.push(request);
        assertEquals(request.headers.get("authorization"), authorization);
        const { pathname, searchParams } = new URL(request.url);
        if (pathname === "/rest/v1/towns") {
          assertEquals(request.method, "GET");
          assertEquals(searchParams.get("id"), `eq.${townId}`);
          assertEquals(searchParams.get("player_id"), `eq.${userId}`);
          return Promise.resolve(Response.json(ownsTown ? [{ id: townId }] : []));
        }
        assertEquals(pathname, "/rest/v1/town_citizens");
        assertEquals(searchParams.get("town_id"), `eq.${townId}`);
        return Promise.resolve(report(request, searchParams));
      },
    },
  });
  return { client, requests };
}

Deno.test("resident plans validate map, metric, direction, literal names and limits", () => {
  const ranking = query({ report: "resident_rankings", metric: "food", direction: "asc" });
  assert(ranking.report === "resident_rankings");
  assertEquals(ranking.limit, 5);
  const name = "O'Neil %_[Jr.] (a+b)?";
  const search = query({ report: "resident_search", name: `  ${name}  `, map: "city", limit: 3 });
  assert(search.report === "resident_search");
  assertEquals(search.name, name);
  assertEquals(search.map, "city");
  assertEquals(search.limit, 3);
  assert(query({ report: "resident_search", name: "🐹".repeat(120), limit: 25 }));
  assert(query({ report: "resident_search", map: "park" }));
  assert(query({ report: "resident_count", map: "home" }));

  const invalid = [
    { report: "resident_rankings", metric: "coins", direction: "asc" },
    { report: "resident_rankings", metric: "food", direction: "random" },
    { report: "resident_rankings", metric: "water", direction: "desc", limit: 26 },
    { report: "resident_rankings", metric: "health", direction: "asc", limit: 1.5 },
    { report: "resident_rankings", metric: "happiness", direction: "desc", limit: "2" },
    { report: "resident_rankings", metric: "food", direction: "asc", name: "Mochi" },
    { report: "resident_search" },
    { report: "resident_search", name: " \t " },
    { report: "resident_search", name: "Mochi\u0000" },
    { report: "resident_search", name: "🐹".repeat(121) },
    { report: "resident_search", name: ["Mochi"], map: "home" },
    { report: "resident_count" },
    { report: "resident_count", map: "downtown" },
    { report: "resident_count", map: "home", limit: 1 },
    { report: "resident_count", map: "home", city: "city" },
  ];
  for (const plan of invalid) {
    assertEquals(validateResidentQuery(plan), null, `Accepted unsupported plan ${JSON.stringify(plan)}`);
  }
});

Deno.test("resident rankings apply metric order and stable ties before the cap", async () => {
  const expected = [
    { citizen_id: 7, name: "Poke", food: 0, map: "home" },
    { citizen_id: 8, name: "Miso", food: 0, map: "home" },
  ];
  const { client, requests } = mockClient((request, params) => {
    assertEquals(request.method, "GET");
    assertEquals(params.get("map"), "eq.home");
    assertEquals(params.get("food"), "not.is.null");
    assertEquals(params.get("select"), "citizen_id,name,food,map");
    assertEquals(params.get("order"), "food.asc.nullslast,citizen_id.asc");
    assertEquals(params.get("limit"), "2");
    return Response.json(expected);
  });
  const plan = query({ report: "resident_rankings", metric: "food", direction: "asc", map: "home", limit: 2 });
  const report = await readResidentReport(client, townId, userId, plan);
  assertEquals(requests.length, 2);
  assertEquals(report?.report, "resident_rankings");
  assert(report?.report === "resident_rankings");
  assertEquals(report.rowLimit, 2);
  assertEquals(report?.rows, expected);
});

Deno.test("explicit ranking limits apply to digits and spelled-out cardinals without confusing town population", () => {
  assertEquals(requestedRankingLimit("Who are the three least healthy pigs in Job City?"), 3);
  assertEquals(requestedRankingLimit("Which twelve pigs are thirstiest?"), 12);
  assertEquals(requestedRankingLimit("Show the top twenty-five residents by health"), 25);
  assertEquals(requestedRankingLimit("Show the bottom 100 residents by food"), 25);
  assertEquals(requestedRankingLimit("I have 32 pigs. Who is the hungriest?"), undefined);
});

Deno.test("resident search sends a case-insensitive exact match for a punctuation-bearing name", async () => {
  const name = "O'Neil %_[Jr.] (a+b)?";
  const expected = [{ citizen_id: 7, name, food: 0, water: null }];
  const { client } = mockClient((request, params) => {
    assertEquals(request.method, "GET");
    const filter = params.get("name");
    assert(filter && filter.startsWith("imatch."), "Expected a case-insensitive regex filter");
    const pattern = new RegExp(filter.slice("imatch.".length), "i");
    assert(pattern.test(name.toUpperCase()));
    for (const differentName of [`X${name}`, `${name} Jr.`, name.replace("%_", "XY"), name.replace("[Jr.]", "[JrX]")]) {
      assert(!pattern.test(differentName), `Matched a different name: ${differentName}`);
    }
    assertEquals(params.get("map"), "eq.city");
    assertEquals(params.get("limit"), "3");
    return Response.json(expected);
  });
  const plan = query({ report: "resident_search", name: `  ${name}  `, map: "city", limit: 3 });
  const report = await readResidentReport(client, townId, userId, plan);
  assert(report);
  assertEquals(report.rows, expected);
  assert(report.sql.includes("c.name ~* $3"));
  assert(!report.sql.includes(name), "The SQL preview should keep the name bound as a parameter");
});

Deno.test("resident counts request an uncapped exact total and preserve zero", async () => {
  for (const count of [0, 31]) {
    const { client } = mockClient((request, params) => {
      assertEquals(request.method, "HEAD");
      assert(request.headers.get("prefer")?.includes("count=exact"));
      assertEquals(params.get("map"), "eq.city");
      assertEquals(params.get("limit"), null);
      return new Response(null, { headers: { "Content-Range": `*/${count}` } });
    });
    const report = await readResidentReport(client, townId, userId, query({ report: "resident_count", map: "city" }));
    assert(report?.report === "resident_count");
    assertEquals(report.rows, [{ map: "city", resident_count: count }]);
    assert(!Object.hasOwn(report, "rowLimit"));
  }
});

Deno.test("all resident reports stop after the ownership check for an unavailable town", async () => {
  const plans = [
    query({ report: "resident_rankings", metric: "happiness", direction: "desc" }),
    query({ report: "resident_search", name: "Mochi" }),
    query({ report: "resident_count", map: "home" }),
  ];
  for (const plan of plans) {
    const { client, requests } = mockClient(() => {
      throw new Error("Unowned town requested resident data");
    }, false);
    assertEquals(await readResidentReport(client, townId, userId, plan), null);
    assertEquals(requests.length, 1);
  }
});
