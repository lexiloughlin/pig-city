import { isAnonymousBearer } from "./auth.ts";

function token(role: string): string {
  return `header.${btoa(JSON.stringify({ role }))}.signature`;
}

Deno.test("anonymous credentials do not trigger signed-in authentication", () => {
  for (const bearer of ["", "sb_publishable_example", "anon-key", token("anon")]) {
    if (!isAnonymousBearer(bearer, "anon-key")) throw new Error("Expected an anonymous credential");
  }
});

Deno.test("user or malformed credentials are not classified as anonymous JWTs", () => {
  for (const bearer of [token("authenticated"), "header.not-json.signature", "invalid"]) {
    if (isAnonymousBearer(bearer, "anon-key")) throw new Error("Unexpected anonymous credential");
  }
});
