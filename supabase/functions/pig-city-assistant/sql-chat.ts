export const SQL_CHAT_MAX_ROWS = 25;

export const SQL_CHAT_REPORTS = {
  overview: {
    title: "Town overview",
    description: "Town name, latest cloud save time, total resident count, and average health and happiness.",
    columns: ["town_name", "saved_at", "resident_count", "average_happiness", "average_health"],
    sql: `select t.name as town_name, t.updated_at as saved_at,
       s.resident_count, s.average_happiness, s.average_health
from public.towns as t
left join public.town_population_summary as s on s.town_id = t.id
where t.id = $1 and t.player_id = auth.uid()
limit $2;`
  },
  residents: {
    title: "Residents",
    description: "Resident ID, name, trait, health, happiness, food, water, and map, in resident ID order.",
    columns: ["citizen_id", "name", "trait", "health", "happiness", "food", "water", "map"],
    sql: `select c.citizen_id, left(c.name, 120) as name, left(c.trait, 80) as trait,
       c.health, c.happiness, c.food, c.water, c.map
from public.town_citizens as c
join public.towns as t on t.id = c.town_id
where c.town_id = $1 and t.player_id = auth.uid()
order by c.citizen_id
limit $2;`
  },
  resident_needs: {
    title: "Resident needs",
    description: "Resident ID, name, current health, happiness, food, water, and map, in resident ID order.",
    columns: ["citizen_id", "name", "health", "happiness", "food", "water", "map"],
    sql: `select c.citizen_id, left(c.name, 120) as name,
       c.health, c.happiness, c.food, c.water, c.map
from public.town_citizens as c
join public.towns as t on t.id = c.town_id
where c.town_id = $1 and t.player_id = auth.uid()
order by c.citizen_id
limit $2;`
  },
  resources: {
    title: "Resource balances",
    description: "Current coin, hay, water, and vegetable balances and their update timestamps, in resource name order.",
    columns: ["resource", "quantity", "updated_at"],
    sql: `select r.resource, r.quantity, r.updated_at
from public.town_resource_balances as r
join public.towns as t on t.id = r.town_id
where r.town_id = $1 and t.player_id = auth.uid()
order by r.resource
limit $2;`
  }
} as const;

export type SqlChatReport = keyof typeof SQL_CHAT_REPORTS;

export function validatedSqlChatPlan(value: unknown): { report: SqlChatReport; limit: number } | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const plan = value as Record<string, unknown>;
  if (typeof plan.report !== "string" || !Object.hasOwn(SQL_CHAT_REPORTS, plan.report)) return null;
  if (typeof plan.limit !== "number" || !Number.isInteger(plan.limit) || plan.limit < 1 || plan.limit > SQL_CHAT_MAX_ROWS) return null;
  return { report: plan.report as SqlChatReport, limit: plan.limit };
}
