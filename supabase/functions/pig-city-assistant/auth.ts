export function isAnonymousBearer(bearer: string, anonymousKey: string): boolean {
  if (!bearer || bearer === anonymousKey || bearer.startsWith("sb_publishable_")) return true;
  const parts = bearer.split(".");
  if (parts.length !== 3) return false;
  try {
    const claims: unknown = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    // Unverified anon claims only downgrade the request to public, never grant town access.
    return typeof claims === "object" && claims !== null && "role" in claims && claims.role === "anon";
  } catch {
    return false;
  }
}
