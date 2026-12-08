import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { SQL_CHAT_MAX_ROWS } from "./sql-chat.ts";

export const RESIDENT_REPORTS = ["resident_rankings", "resident_search", "resident_count"] as const;
export const RESIDENT_METRICS = {
  health: "health",
  happiness: "happiness",
  food: "food level",
  water: "water level",
} as const;
export const RESIDENT_MAPS = { home: "Home Town", city: "Job City", park: "Squealtopia" } as const;

type Metric = keyof typeof RESIDENT_METRICS;
type SavedMap = keyof typeof RESIDENT_MAPS;
export type ResidentQueryPlan =
  | { report: "resident_rankings"; metric: Metric; direction: "asc" | "desc"; map?: SavedMap; limit: number }
  | { report: "resident_search"; name?: string; map?: SavedMap; limit: number }
  | { report: "resident_count"; map: SavedMap };

const searchColumns = ["citizen_id", "name", "trait", "health", "happiness", "food", "water", "map"];
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const countWords = [
  "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen",
  "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty one", "twenty two", "twenty three", "twenty four", "twenty five",
];
const countToken = `([1-9][0-9]{0,8}|${[...countWords].reverse().map(word => word.replace(" ", "[- ]")).join("|")})`;
const rankingCountPatterns = [
  new RegExp(`\\b(?:top|bottom)\\s+${countToken}\\b`, "i"),
  new RegExp(`\\b${countToken}\\s+(?:hungriest|thirstiest|happiest|unhappiest|healthiest|sickest|least|most)\\b`, "i"),
  new RegExp(`\\b(?:which|what)\\s+${countToken}\\s+(?:guinea pigs|pigs|piggies|residents)\\b`, "i"),
];

export function requestedRankingLimit(question: string): number | undefined {
  for (const pattern of rankingCountPatterns) {
    const count = pattern.exec(question)?.[1]?.toLowerCase().replace("-", " ");
    if (count) return Math.min(SQL_CHAT_MAX_ROWS, Number(count) || countWords.indexOf(count) + 1);
  }
}

export function isResidentReport(value: unknown): value is ResidentQueryPlan["report"] {
  return RESIDENT_REPORTS.some(report => value === report);
}

export function isResidentQuery(plan: { report: string }): plan is ResidentQueryPlan {
  return isResidentReport(plan.report);
}

export function validateResidentQuery(value: unknown): ResidentQueryPlan | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { report, metric, direction, name, map, limit, ...extra } = value as Record<string, unknown>;
  if (!isResidentReport(report) || Object.keys(extra).length) return null;
  if (map !== undefined && (typeof map !== "string" || !Object.hasOwn(RESIDENT_MAPS, map))) return null;
  const savedMap = map as SavedMap | undefined;
  if (report === "resident_count") {
    if (!savedMap || metric !== undefined || direction !== undefined || name !== undefined || limit !== undefined) return null;
    return { report, map: savedMap };
  }

  const rowLimit = limit === undefined ? (report === "resident_rankings" ? 5 : SQL_CHAT_MAX_ROWS) : limit;
  if (typeof rowLimit !== "number" || !Number.isInteger(rowLimit) || rowLimit < 1 || rowLimit > SQL_CHAT_MAX_ROWS) return null;
  if (report === "resident_rankings") {
    if (name !== undefined || typeof metric !== "string" || !Object.hasOwn(RESIDENT_METRICS, metric) ||
        (direction !== "asc" && direction !== "desc")) return null;
    return { report, metric: metric as Metric, direction, map: savedMap, limit: rowLimit };
  }

  if (metric !== undefined || direction !== undefined || (name === undefined && !savedMap)) return null;
  if (name === undefined) return { report, map: savedMap, limit: rowLimit };
  if (typeof name !== "string" || /\p{Cc}/u.test(name)) return null;
  const trimmed = name.trim();
  if (!trimmed || [...trimmed].length > 120) return null;
  return { report, name: trimmed, map: savedMap, limit: rowLimit };
}

export function residentNamePattern(name: string): string {
  return `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`;
}

function displayResident(row: Record<string, unknown>): Record<string, unknown> {
  return {
    ...row,
    ...(typeof row.name === "string" ? { name: [...row.name].slice(0, 120).join("") } : {}),
    ...(typeof row.trait === "string" ? { trait: [...row.trait].slice(0, 80).join("") } : {}),
  };
}

const ownerScope = `from public.town_citizens as c
join public.towns as t on t.id = c.town_id
where c.town_id = $1 and t.player_id = auth.uid()`;
const execution = "Executed through the authenticated, owner-scoped PostgreSQL Data API.";

export async function readResidentReport(client: SupabaseClient, townId: string, userId: string, plan: ResidentQueryPlan) {
  const town = await client.from("towns").select("id").eq("id", townId).eq("player_id", userId).maybeSingle();
  if (town.error) throw town.error;
  if (!town.data) return null;

  if (plan.report === "resident_count") {
    const { count, error } = await client.from("town_citizens").select("citizen_id", { count: "exact", head: true })
      .eq("town_id", townId).eq("map", plan.map);
    if (error) throw error;
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) {
      throw new Error("Resident count missing from the database response");
    }
    const area = RESIDENT_MAPS[plan.map];
    return {
      report: plan.report, title: `${area} resident count`, columns: ["map", "resident_count"],
      answer: `${number.format(count)} ${count === 1 ? "resident was" : "residents were"} in ${area} in the latest cloud save.`,
      rows: [{ map: plan.map, resident_count: count }],
      sql: `select $2::text as map, count(*) as resident_count\n${ownerScope} and c.map = $2;`,
      execution,
    };
  }

  const ranking = plan.report === "resident_rankings";
  const columns = ranking ? ["citizen_id", "name", plan.metric, "map"] : searchColumns;
  let query = client.from("town_citizens").select(columns.join(",")).eq("town_id", townId);
  if (plan.map) query = query.eq("map", plan.map);
  const name = plan.report === "resident_search" ? plan.name : undefined;
  if (name) query = query.filter("name", "imatch", residentNamePattern(name));
  if (ranking) {
    query = query.not(plan.metric, "is", null).order(plan.metric, { ascending: plan.direction === "asc", nullsFirst: false });
  }
  const { data, error } = await query.order("citizen_id").limit(plan.limit);
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error("Resident rows missing from the database response");
  const rows: unknown[] = data;
  if (!rows.every((row): row is Record<string, unknown> => typeof row === "object" && row !== null && !Array.isArray(row))) {
    throw new Error("Invalid resident row in the database response");
  }

  const area = plan.map ? RESIDENT_MAPS[plan.map] : "your town";
  const score = ranking ? RESIDENT_METRICS[plan.metric] : "";
  const first = ranking && plan.direction === "asc" ? "lowest" : "highest";
  const title = ranking ? "Resident rankings" : name ? "Resident lookup" : `${area} residents`;
  const answer = ranking && rows.length ? `Showing recorded ${score} scores in ${area}, ${first} first.`
    : name && !rows.length ? `No resident named “${name}” was found in ${area} in the latest cloud save.`
    : plan.map && rows.length ? `The last cloud save records these residents in ${area}.` : undefined;
  const parameters = [plan.map && "c.map = $2", name && `c.name ~* $${plan.map ? 3 : 2}`,
    ranking && `c.${plan.metric} is not null`].filter(Boolean);
  const where = parameters.length ? `\n  and ${parameters.join("\n  and ")}` : "";
  const order = ranking ? `c.${plan.metric} ${plan.direction} nulls last, c.citizen_id` : "c.citizen_id";
  const limitParameter = 2 + Number(!!plan.map) + Number(!!name);
  return {
    report: plan.report, title, columns, ...(answer ? { answer } : {}), rows: rows.map(displayResident), rowLimit: plan.limit,
    sql: `select ${columns.map(column => `c.${column}`).join(", ")}\n${ownerScope}${where}\norder by ${order}\nlimit $${limitParameter};`,
    execution,
  };
}
