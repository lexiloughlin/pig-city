import { assertEquals, assertRejects, assertThrows } from "jsr:@std/assert@1";
import { consumeAssistantQuota, resolveServiceApiKey } from "./quota.ts";

Deno.test("reads Supabase's named secret key and supports legacy JWT keys", () => {
  assertEquals(resolveServiceApiKey('{"default":"sb_secret_staging"}', "legacy.jwt.key"), "sb_secret_staging");
  assertEquals(resolveServiceApiKey(undefined, "legacy.jwt.key"), "legacy.jwt.key");
  assertEquals(resolveServiceApiKey(undefined, "not-a-jwt"), null);
});

Deno.test("rejects malformed or missing named secret key configuration", () => {
  assertThrows(() => resolveServiceApiKey("[]", undefined), Error);
  assertThrows(() => resolveServiceApiKey('{"other":"sb_secret_staging"}', undefined), Error);
  assertThrows(() => resolveServiceApiKey("{", undefined), SyntaxError);
});

Deno.test("sends a secret only in apikey and checks the quota RPC result", async () => {
  const requests: Request[] = [];
  const allowed = await consumeAssistantQuota(
    "https://project.supabase.co",
    "sb_secret_staging",
    "a".repeat(64),
    10,
    async (input, init) => {
      requests.push(new Request(input, init));
      return Response.json(true);
    }
  );
  const request = requests[0];
  assertEquals(allowed, true);
  assertEquals(request?.headers.get("apikey"), "sb_secret_staging");
  assertEquals(request?.headers.get("authorization"), null);
  assertEquals(await request?.json(), {
    p_subject_hash: "a".repeat(64),
    p_request_limit: 10,
    p_window_seconds: 3600
  });
});

Deno.test("rejects quota RPC failures and non-boolean responses", async () => {
  await assertRejects(
    () => consumeAssistantQuota("https://project.supabase.co", "sb_secret_staging", "b".repeat(64), 10,
      async () => new Response("Invalid JWT", {status: 401})),
    Error,
    "HTTP 401"
  );
  await assertRejects(
    () => consumeAssistantQuota("https://project.supabase.co", "sb_secret_staging", "b".repeat(64), 10,
      async () => Response.json({allowed: true})),
    Error,
    "invalid response"
  );
});
