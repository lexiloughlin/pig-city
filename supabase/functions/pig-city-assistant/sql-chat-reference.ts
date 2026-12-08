import { followUpMap, type RememberedSqlReport, withFollowUpMap } from "./sql-chat-context.ts";
import { type SqlChatPlan } from "./sql-chat-planner.ts";

type Resolution = { kind: "plan"; plan: SqlChatPlan } | { kind: "clarify" | "model" };

const namedOrdinal = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
const ordinalReference = new RegExp(
  `\\b(${namedOrdinal.join("|")}|[1-9][0-9]{0,7}(?:st|nd|rd|th)) (?:answered )?(?:question|report|answer|request|one)\\b`,
);
const earlierReference = /\b(?:go back to|back to|return to|revisit|(?:earlier|previous|prior) (?:(?:hunger|food|water|health|happiness|resident|population|town) )?(?:question|report|answer|request|one|list|ranking|count|roster)|from earlier|i asked (?:earlier|before)|we (?:did|discussed) earlier)\b/;
const agoWords = ["one", "two", "three", "four", "five", "six"];
const agoReference = /\b(one|two|three|four|five|six|[1-9][0-9]{0,7}) (?:questions?|reports?|answers?|messages?) ago\b/;
const mapReference = /\b(?:what about|how about|in|for|on|try) (?:the )?(home town|hometown|job city|squealtopia|theme park|park)\b/g;

function matchingTopic(text: string, plan: SqlChatPlan): boolean {
  if (plan.report === "resident_search" && plan.name && text.includes(plan.name.toLowerCase())) return true;
  if (/\b(?:count|headcount|population|how many (?:pigs|residents|piggies))\b/.test(text)) {
    return plan.report === "resident_count" ||
      (plan.report === "overview" && plan.fields.length === 1 && plan.fields[0] === "resident_count");
  }
  if (/\b(?:hunger|hungriest|food ranking|food list)\b/.test(text)) {
    return plan.report === "resident_rankings" && plan.metric === "food";
  }
  if (/\b(?:thirst|thirstiest|water ranking|water list)\b/.test(text)) {
    return plan.report === "resident_rankings" && plan.metric === "water";
  }
  if (/\b(?:health|healthiest|sickest)\b/.test(text)) {
    return plan.report === "resident_rankings" && plan.metric === "health";
  }
  if (/\b(?:happiness|happiest|unhappiest)\b/.test(text)) {
    return plan.report === "resident_rankings" && plan.metric === "happiness";
  }
  if (/\b(?:ranking|rankings|ranked list)\b/.test(text)) return plan.report === "resident_rankings";
  if (/\b(?:roster|resident list|pig list|list of (?:pigs|residents))\b/.test(text)) {
    return plan.report === "residents" || plan.report === "resident_needs" ||
      (plan.report === "resident_search" && plan.name === undefined);
  }
  if (/\b(?:needs|wellbeing|well-being)\b/.test(text)) return plan.report === "resident_needs";
  if (/\b(?:resources|stock|inventory|balances|balance|coins|treasury|hay)\b/.test(text)) return plan.report === "resources";
  return false;
}

export function mayReferToPreviousReports(question: string): boolean {
  return /^(?:and\b|(?:what|how) about\b|same\b)/i.test(question.trim()) ||
    /\b(?:earlier|previous|prior|instead|same|those|these|them|their|that (?:one|report|list|ranking)|last (?:one|report|question))\b/i.test(question);
}

export function resolveSqlChatReference(question: string, history: RememberedSqlReport[]): Resolution {
  const latest = history.at(-1);
  const bareMap = followUpMap(question);
  if (bareMap) {
    const plan = withFollowUpMap(latest?.plan, bareMap);
    return plan ? { kind: "plan", plan } : { kind: "clarify" };
  }

  const text = question.toLowerCase().replace(/\s+/g, " ");
  const ordinal = text.match(ordinalReference)?.[1] ??
    text.match(/\b(?:report|question|answer) (?:number |#)?([1-9][0-9]{0,7})\b/)?.[1];
  const ago = text.match(agoReference)?.[1];
  const beforeLast = /\b(?:one|question|report|answer) before (?:that|last|the last)\b/.test(text);
  if (!ordinal && !ago && !beforeLast && !earlierReference.test(text)) return { kind: "model" };
  if (!latest) return { kind: "clarify" };

  let selected: RememberedSqlReport | undefined;
  if (ordinal) {
    const turn = Number.parseInt(ordinal, 10) || namedOrdinal.indexOf(ordinal) + 1;
    selected = history.find(entry => entry.turn === turn);
  } else if (ago) {
    selected = history.at(-(Number(ago) || (agoWords.indexOf(ago) + 1)));
  } else if (beforeLast) {
    selected = history.at(-2);
  } else {
    const matching = history.filter(entry => matchingTopic(text, entry.plan));
    if (matching.length && new Set(matching.map(entry => JSON.stringify(entry.plan))).size === 1) {
      selected = matching.at(-1);
    } else if (matching.length > 1) {
      return { kind: "clarify" };
    } else if (/\b(?:earlier|prior|previous) (?:question|report|answer|request|one)\b/.test(text) &&
        !/\b(?:earlier|prior|previous) (?:question|report|answer|request|one) (?:about|on)\b/.test(text) &&
        history.length === 2 && history[0].turn === 1) {
      selected = history[0];
    }
  }

  if (!selected) return { kind: "clarify" };
  const mapName = [...text.matchAll(mapReference)].at(-1)?.[1];
  const map = mapName ? followUpMap(mapName) : undefined;
  if (!map && /\b(?:but|instead|change it to)\b/.test(text)) return { kind: "model" };
  const plan = map ? withFollowUpMap(selected.plan, map) : selected.plan;
  return plan ? { kind: "plan", plan } : { kind: "clarify" };
}
