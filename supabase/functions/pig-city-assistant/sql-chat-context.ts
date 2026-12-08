import { type SqlChatPlan, validateSqlChatSelection } from "./sql-chat-planner.ts";
import { type ResidentQueryPlan } from "./sql-chat-residents.ts";

type ContextScope = { userId: string; townId: string };
const encoder = new TextEncoder();

function signedPayload(scope: ContextScope, plan: SqlChatPlan): Uint8Array<ArrayBuffer> {
  return encoder.encode(JSON.stringify(["pigcity-sql-context:v1", scope.userId, scope.townId, plan]));
}

export async function sealSqlChatContext(key: CryptoKey, scope: ContextScope, plan: SqlChatPlan) {
  const bytes = await crypto.subtle.sign("HMAC", key, signedPayload(scope, plan));
  const signature = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
  return { plan, signature };
}

export async function readSqlChatContext(key: CryptoKey, scope: ContextScope, value: unknown): Promise<SqlChatPlan | null> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { plan, signature, ...extra } = value as Record<string, unknown>;
  if (Object.keys(extra).length || typeof signature !== "string" || !/^[a-f0-9]{64}$/.test(signature)) return null;
  const selection = validateSqlChatSelection(plan);
  if (!selection || selection.report === "unsupported") return null;
  const bytes = Uint8Array.from(signature.match(/../g) ?? [], hex => Number.parseInt(hex, 16));
  return await crypto.subtle.verify("HMAC", key, bytes, signedPayload(scope, selection)) ? selection : null;
}

export function followUpMap(question: string): ResidentQueryPlan["map"] {
  const phrase = question.trim().toLowerCase().replace(/[.?!.]+$/, "").trim().replace(/\s+/g, " ")
    .replace(/^(?:and )?(?:(?:what|how) about )?(?:in |for |on )?(?:the )?/, "");
  switch (phrase) {
    case "home town": case "hometown": return "home";
    case "job city": return "city";
    case "squealtopia": case "park": case "theme park": return "park";
  }
}

export function withFollowUpMap(previous: SqlChatPlan | undefined, map: NonNullable<ResidentQueryPlan["map"]>): ResidentQueryPlan | null {
  if (!previous) return null;
  switch (previous.report) {
    case "resident_rankings": case "resident_search": case "resident_count": return { ...previous, map };
    case "residents": case "resident_needs": return { report: "resident_search", map, limit: previous.limit };
    case "overview":
      return previous.fields.length === 1 && previous.fields[0] === "resident_count" ? { report: "resident_count", map } : null;
    default: return null;
  }
}
