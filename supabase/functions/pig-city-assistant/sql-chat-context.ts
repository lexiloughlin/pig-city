import { type SqlChatPlan, validateSqlChatSelection } from "./sql-chat-planner.ts";
import { type ResidentQueryPlan } from "./sql-chat-residents.ts";

type ContextScope = { userId: string; townId: string };
const encoder = new TextEncoder();

function signedPayload(scope: ContextScope, plan: SqlChatPlan): Uint8Array<ArrayBuffer> {
  return encoder.encode(JSON.stringify(["pigcity-sql-context:v1", scope.userId, scope.townId, plan]));
}

export async function sealSqlChatContext(key: CryptoKey, scope: ContextScope, plan: SqlChatPlan) {
  const normalized = validateSqlChatSelection(plan);
  if (!normalized || normalized.report === "unsupported") throw new Error("Invalid SQL Chat context plan");
  const bytes = await crypto.subtle.sign("HMAC", key, signedPayload(scope, normalized));
  const signature = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
  return { plan: normalized, signature };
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
  const phrase = question.trim().toLowerCase().replace(/[.?!]+$/, "").trim().replace(/\s+/g, " ")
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

export const SQL_CHAT_MEMORY_LIMIT = 6;
export type RememberedSqlReport = { turn: number; plan: SqlChatPlan };

function signedHistory(scope: ContextScope, reports: RememberedSqlReport[]): Uint8Array<ArrayBuffer> {
  return encoder.encode(JSON.stringify(["pigcity-sql-history:v1", scope.userId, scope.townId, reports]));
}

export async function sealSqlChatHistory(
  key: CryptoKey, scope: ContextScope, previous: RememberedSqlReport[], plan: SqlChatPlan,
) {
  const normalized = validateSqlChatSelection(plan);
  if (!normalized || normalized.report === "unsupported") throw new Error("Invalid SQL Chat context plan");
  const turn = (previous.at(-1)?.turn ?? 0) + 1;
  const reports = [...previous, { turn, plan: normalized }].slice(-SQL_CHAT_MEMORY_LIMIT);
  const bytes = await crypto.subtle.sign("HMAC", key, signedHistory(scope, reports));
  const signature = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
  return { reports, signature };
}

export async function readSqlChatHistory(
  key: CryptoKey, scope: ContextScope, value: unknown,
): Promise<RememberedSqlReport[] | null> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (Object.hasOwn(value, "plan")) {
    const prior = await readSqlChatContext(key, scope, value);
    return prior ? [{ turn: 1, plan: prior }] : null;
  }

  const { reports, signature, ...extra } = value as Record<string, unknown>;
  if (Object.keys(extra).length || !Array.isArray(reports) || !reports.length || reports.length > SQL_CHAT_MEMORY_LIMIT ||
      typeof signature !== "string" || !/^[a-f0-9]{64}$/.test(signature)) return null;

  const normalized: RememberedSqlReport[] = [];
  for (const entry of reports) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    const { turn, plan, ...rest } = entry as Record<string, unknown>;
    const previous = normalized.at(-1);
    if (Object.keys(rest).length || typeof turn !== "number" || !Number.isSafeInteger(turn) || turn < 1 ||
        (previous && turn !== previous.turn + 1)) return null;
    const report = validateSqlChatSelection(plan);
    if (!report || report.report === "unsupported") return null;
    normalized.push({ turn, plan: report });
  }

  const bytes = Uint8Array.from(signature.match(/../g) ?? [], hex => Number.parseInt(hex, 16));
  return await crypto.subtle.verify("HMAC", key, bytes, signedHistory(scope, normalized)) ? normalized : null;
}
