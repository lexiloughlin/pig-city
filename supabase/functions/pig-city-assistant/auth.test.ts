import { isAnonymousBearer, trustedClientIp } from "./auth.ts";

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

Deno.test("client IP trusts only the gateway-stamped Cloudflare header", () => {
  const trusted = trustedClientIp(new Headers({
    "cf-connecting-ip": "203.0.113.8",
    "x-real-ip": "198.51.100.4",
    "x-forwarded-for": "192.0.2.9, 198.51.100.5"
  }));
  if (trusted !== "203.0.113.8") throw new Error("Expected the Cloudflare client IP");

  const forwardedOnly = trustedClientIp(new Headers({
    "x-real-ip": "198.51.100.4",
    "x-forwarded-for": "192.0.2.9"
  }));
  if (forwardedOnly !== null) throw new Error("Untrusted forwarding headers must be ignored");
});
