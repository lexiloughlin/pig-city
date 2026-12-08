"""The mayor's dashboard logic: a city health score and a list of things that need attention.

Pure Python. It takes plain numbers (read from the analytics views by views/overview.py) and returns scores and alerts,
so every rule can be tested without a database or a browser. Nothing here is estimated by a language model: each rule
is a fixed threshold on counts already stored in the database.
"""
from __future__ import annotations

from dataclasses import dataclass

SEVERITY_ORDER = {"critical": 0, "warning": 1, "info": 2, "good": 3}
SEVERITY_ICON = {"critical": "🔴", "warning": "🟠", "info": "🔵", "good": "🟢"}

# Thresholds in one place so the dashboard's "How alerts work" box can state them exactly.
UNEMPLOYMENT_WARN, UNEMPLOYMENT_CRITICAL = 10.0, 25.0     # % of pigs without a job
OCCUPANCY_WARN = 95.0                                     # % of housing capacity in use
LOW_HAPPINESS = 40                                        # happiness (0-100) below this is "unhappy"
RUNWAY_WARN_DAYS, RUNWAY_CRITICAL_DAYS = 7, 3             # days until the treasury or a resource runs out


@dataclass(frozen=True)
class Alert:
    severity: str          # critical | warning | info | good
    title: str
    detail: str
    page: str = ""         # key of the page that helps ("guinea-pigs", "buildings", "businesses", ...)
    action: str = ""       # button label for that page
    question: str = ""     # a question the mayor's assistant can answer about this issue

    @property
    def icon(self) -> str:
        return SEVERITY_ICON[self.severity]


def pct(part: float, whole: float) -> float:
    return 100.0 * part / whole if whole else 0.0


def runway_days(stock: float, change_per_day: float | None) -> float | None:
    """Days until `stock` reaches zero at the current daily change; None when it is not shrinking."""
    if change_per_day is None or change_per_day >= 0:
        return None
    return max(stock, 0) / -change_per_day


def scores(s: dict) -> dict:
    """Five 0-100 sub-scores and their average. A sub-score is left out when the city has no data for it."""
    out: dict[str, float] = {}
    pop = s["population"]
    if pop:
        out["Jobs"] = pct(s["employed"], pop)
        out["Housing"] = pct(pop - s["homeless"], pop)
        out["Happiness"] = float(s["avg_happiness"] or 0)
    if s["businesses"]:
        out["Business"] = pct(s["businesses"] - len(s["losing"]), s["businesses"])
    days = runway_days(s["treasury"], s["treasury_per_day"])
    out["Treasury"] = 100.0 if days is None else min(100.0, days * 10)
    overall = sum(out.values()) / len(out)
    return {"parts": {k: round(v) for k, v in out.items()}, "overall": round(overall), "label": label(overall)}


def label(overall: float) -> str:
    return "Thriving" if overall >= 80 else "Stable" if overall >= 60 else "Strained" if overall >= 40 else "Struggling"


def alerts(s: dict) -> list[Alert]:
    """Everything the mayor should look at, most urgent first. Always returns at least one alert."""
    found: list[Alert] = []
    pop, unemployed = s["population"], s["unemployed"]

    days = runway_days(s["treasury"], s["treasury_per_day"])
    if days is not None and days < RUNWAY_WARN_DAYS:
        found.append(Alert("critical" if days < RUNWAY_CRITICAL_DAYS else "warning", "The treasury is shrinking",
                           f"{s['treasury']} coins left, falling {-s['treasury_per_day']:.1f} a day: about {days:.0f} day(s) of money.",
                           "analytics", "See the money", "What did the city spend its coins on over the last 5 days, and what came in?"))

    if pop:
        rate = pct(unemployed, pop)
        if rate >= UNEMPLOYMENT_WARN:
            found.append(Alert("critical" if rate >= UNEMPLOYMENT_CRITICAL else "warning", "High unemployment",
                               f"{unemployed} of {pop} pigs ({rate:.0f}%) have no job" + (f"; {s['open_jobs']} job(s) are open." if s["open_jobs"] else "; no jobs are open, so a new business is needed."),
                               "guinea-pigs" if s["open_jobs"] else "businesses", "Match pigs to jobs" if s["open_jobs"] else "Open a business", "Which guinea pigs are unemployed, and which businesses have open positions?"))
        elif unemployed and s["open_jobs"]:
            found.append(Alert("info", "Jobs and job seekers can be matched",
                               f"{unemployed} pig(s) have no job and {s['open_jobs']} position(s) are open.", "guinea-pigs", "Match pigs to jobs", "Which guinea pigs are unemployed, and which businesses have open positions?"))

    if s["homeless"]:
        found.append(Alert("warning", "Pigs without a home", f"{s['homeless']} pig(s) are not assigned to any household.", "guinea-pigs", "Find them a home", "Which guinea pigs have no home, and which buildings have available housing?"))
    occupancy = pct(s["housed"], s["capacity"])
    if s["capacity"] and occupancy >= OCCUPANCY_WARN:
        found.append(Alert("warning", "Housing is nearly full", f"{s['housed']} of {s['capacity']} spaces used ({occupancy:.0f}%). Arrivals will have nowhere to live.",
                           "buildings", "Build or upgrade homes", "Which buildings have available housing, and which district has the most pigs?"))

    if s["losing"]:
        worst = sorted(s["losing"], key=lambda b: b["profit_coins"])[:3]
        names = ", ".join(f"{b['business_name']} ({int(b['profit_coins'])})" for b in worst)
        found.append(Alert("warning", f"{len(s['losing'])} of {s['businesses']} businesses are losing money", f"Biggest losses: {names}.", "businesses", "Review prices and stock", "For each business that is losing money, show its revenue, expenses and customer visits."))

    for r in s["resources"]:
        days = runway_days(r["quantity"], r["net_per_day"])
        if r["quantity"] <= 0:
            found.append(Alert("critical", f"Out of {r['resource'].lower()}", f"The city has no {r['resource'].lower()} left.", "analytics", "See resource flows", f"How much {r['resource'].lower()} was made and used each day?"))
        elif days is not None and days < RUNWAY_WARN_DAYS:
            found.append(Alert("critical" if days < RUNWAY_CRITICAL_DAYS else "warning", f"{r['resource']} is running down",
                               f"{r['quantity']:g} {r['unit']} left, using {-r['net_per_day']:.1f} more than is made each day: about {days:.0f} day(s).", "analytics", "See resource flows", f"How much {r['resource'].lower()} was made and used each day?"))

    if s["unhappy"]:
        found.append(Alert("warning", "Unhappy pigs", f"{s['unhappy']} pig(s) have happiness below {LOW_HAPPINESS}.", "guinea-pigs", "Look at them", "Which guinea pigs have the lowest happiness, and where do they live and work?"))

    if not found:
        found.append(Alert("good", "All clear", "Jobs, housing, businesses, money and supplies are all within their limits."))
    return sorted(found, key=lambda a: SEVERITY_ORDER[a.severity])


DEFAULT_QUESTIONS = [
    "How many guinea pigs live in my city, and how many have a job?",
    "Which businesses generate the most revenue?",
    "How has my city's population changed over time?",
    "Which district has the highest population?",
]


def suggested_questions(found: list[Alert], limit: int = 6) -> list[str]:
    """Questions tied to today's alerts first, then a few general ones."""
    out: list[str] = []
    for q in [a.question for a in found if a.question] + DEFAULT_QUESTIONS:
        if q not in out:
            out.append(q)
    return out[:limit]


def briefing(s: dict, score: dict, found: list[Alert], max_chars: int = 1500) -> str:
    """A short plain-text summary of the city for the assistant. Built from the same numbers and rules the dashboard shows."""
    lines = [f"Health score {score['overall']}/100 ({score['label']}). Population {s['population']}, employed {s['employed']}, treasury {s['treasury']} coins, "
             f"{s['businesses']} businesses ({len(s['losing'])} losing money), {s['open_jobs']} open jobs, housing {s['housed']}/{s['capacity']} used.",
             "Open issues:"]
    lines += [f"- {a.title}: {a.detail}" + (f" (page to use: {a.page})" if a.page else "") for a in found if a.severity != "good"] or ["- none"]
    return "\n".join(lines)[:max_chars]
