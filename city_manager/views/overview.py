"""The mayor's dashboard: one screen with the health of the whole city, what needs attention, and a way to act on it.

Every number comes from the analytics views (scoped to the signed-in city), and every alert is a fixed rule in core/mayor.py.
"""
from html import escape

import pandas as pd
import plotly.express as px
import streamlit as st

from core import auth, crud, db, mayor
from views import day, town_operations, ui

GOOD, BAD = "#117e73", "#ba544f"
CATEGORY_COLORS = {"home": "#14877d", "business": "#366c9b", "farm": "#bc8129", "civic": "#9b6077", "decor": "#697877"}
HOW_IT_WORKS = f"""
**Health score** = the average of up to five 0-100 parts.
- **Jobs**: share of pigs who have a job. **Housing**: share of pigs who have a home. **Happiness**: average happiness.
- **Business**: share of businesses that are not losing money (revenue − expenses ≥ 0). **Treasury**: 100 when the treasury is not shrinking, otherwise 10 points per day of money left (10+ days = 100).
- Bands: 80+ Thriving, 60+ Stable, 40+ Strained, below 40 Struggling.

**Alerts** are fixed rules, not guesses: unemployment ≥ {mayor.UNEMPLOYMENT_WARN:.0f}% (critical at {mayor.UNEMPLOYMENT_CRITICAL:.0f}%), housing ≥ {mayor.OCCUPANCY_WARN:.0f}% full, a business with negative profit,
pigs with no home, happiness below {mayor.LOW_HAPPINESS}, and a treasury or resource that will run out within {mayor.RUNWAY_WARN_DAYS} days ({mayor.RUNWAY_CRITICAL_DAYS} is critical) at its recent daily change.
Treasury trends use up to 5 recorded snapshots. Resource trends use up to 3 recorded days of movements.
"""


def _num(df: pd.DataFrame, cols) -> pd.DataFrame:
    for c in cols:
        if c in df:
            df[c] = pd.to_numeric(df[c], errors="coerce").fillna(0)
    return df


def _frame(sql: str, p: dict, numeric=()) -> pd.DataFrame:
    return _num(pd.DataFrame(db.rows(sql, p)), numeric)


def _csv(label: str, df: pd.DataFrame, name: str) -> None:
    if not df.empty:
        st.download_button(label, df.to_csv(index=False).encode(), file_name=name, mime="text/csv", key=f"dl_{label}_{name}")


def load(city_id: int) -> dict:
    """Reads everything the dashboard shows. One place, so the page itself only draws."""
    p = {"city": city_id}
    d = {"info": db.one("SELECT city_name, current_day, treasury_coins FROM v_cities WHERE city_id = :city", p)}
    d["daily"] = _frame("SELECT game_day, population, employed, unemployed, treasury_coins FROM v_city_daily_stats WHERE city_id = :city ORDER BY game_day", p,
                        ["population", "employed", "unemployed", "treasury_coins"])
    d["pigs"] = _frame("""SELECT citizen_name, fur_color, personality, happiness, health, home_building, home_district, job_title, employer_name, wage_coins,
                                 employment_status, arrived_day FROM v_citizens WHERE city_id = :city ORDER BY citizen_name""", p, ["happiness", "health", "wage_coins"])
    d["buildings"] = _frame("""SELECT v.building_id, v.building_name, v.building_type, v.category, v.level, v.max_level,
                               v.district_name, v.island_name, v.housing_capacity, v.residents, v.available_housing,
                               b.district_id, b.grid_x, b.grid_y, bt.base_cost, bt.base_housing_capacity
                               FROM v_buildings v JOIN buildings b ON b.building_id = v.building_id
                               JOIN building_types bt ON bt.building_type_id = b.building_type_id
                               WHERE v.city_id = :city ORDER BY v.category, v.building_name""", p,
                            ["level", "max_level", "housing_capacity", "residents", "available_housing", "grid_x", "grid_y"])
    d["biz"] = _frame("""SELECT business_name, industry, owner_name, district_name, employees, open_positions, revenue_coins, expense_coins, profit_coins,
                                customer_visits, unique_customers, repeat_customers FROM v_businesses WHERE city_id = :city ORDER BY profit_coins DESC""", p,
                      ["employees", "open_positions", "revenue_coins", "expense_coins", "profit_coins", "customer_visits", "unique_customers", "repeat_customers"])
    d["stocks"] = _frame("SELECT resource_name, quantity, unit FROM v_resource_stocks WHERE city_id = :city ORDER BY resource_name", p, ["quantity"])
    d["moves"] = _frame("""SELECT game_day, resource_name, movement_type, SUM(quantity) AS quantity FROM v_resource_movements
                           WHERE city_id = :city GROUP BY game_day, resource_name, movement_type ORDER BY game_day""", p, ["quantity"])
    d["recent"] = _frame("""SELECT game_day AS day, txn_type AS type, amount_coins AS coins, paid_by, paid_to, memo FROM v_transactions
                            WHERE city_id = :city ORDER BY game_day DESC, transaction_id DESC LIMIT 25""", p)
    hall = _frame("SELECT level, district_name FROM v_buildings WHERE city_id = :city AND building_type = 'Town Hall' ORDER BY level DESC LIMIT 1", p, ["level"])
    d["hall"] = hall.iloc[0].to_dict() if not hall.empty else None
    d["ledger"] = _frame("""SELECT transaction_id, game_day AS day, txn_type AS type, amount_coins AS coins, paid_by, paid_to, memo FROM v_transactions
                            WHERE city_id = :city ORDER BY game_day DESC, transaction_id DESC""", p, ["coins"])
    return d


def treasury_per_day(daily: pd.DataFrame) -> float | None:
    recent = daily.tail(5)
    if len(recent) < 2:
        return None
    elapsed = recent["game_day"].iloc[-1] - recent["game_day"].iloc[0]
    return float(recent["treasury_coins"].iloc[-1] - recent["treasury_coins"].iloc[0]) / elapsed if elapsed > 0 else None


def resource_trends(d: dict) -> list[dict]:
    """Net change per day (made minus used) for each resource over the last 3 recorded days."""
    moves, out = d["moves"], []
    last_days = sorted(moves["game_day"].unique())[-3:] if not moves.empty else []
    for _, r in d["stocks"].iterrows():
        mine = moves[(moves["resource_name"] == r["resource_name"]) & (moves["game_day"].isin(last_days))] if last_days else None
        made = mine.loc[mine["movement_type"] == "production", "quantity"].sum() if mine is not None else 0.0
        used = mine.loc[mine["movement_type"] == "consumption", "quantity"].sum() if mine is not None else 0.0
        out.append({"resource": r["resource_name"], "quantity": float(r["quantity"]), "unit": r["unit"],
                    "net_per_day": float(made - used) / len(last_days) if last_days else None, "made": float(made), "used": float(used)})
    return out


def snapshot(d: dict) -> dict:
    pigs, biz, bld = d["pigs"], d["biz"], d["buildings"]
    pop = len(pigs)
    employed = int((pigs["employment_status"] == "employed").sum()) if pop else 0
    losing = biz[biz["profit_coins"] < 0][["business_name", "profit_coins"]].to_dict("records") if not biz.empty else []
    homes = bld[bld["housing_capacity"] > 0] if not bld.empty else bld
    return {
        "population": pop, "employed": employed, "unemployed": pop - employed,
        "homeless": int(pigs["home_building"].isna().sum()) if pop else 0,
        "capacity": int(homes["housing_capacity"].sum()) if not homes.empty else 0,
        "housed": int(homes["residents"].sum()) if not homes.empty else 0,
        "open_jobs": int(biz["open_positions"].sum()) if not biz.empty else 0,
        "businesses": len(biz), "losing": losing,
        "treasury": int(d["info"]["treasury_coins"]), "treasury_per_day": treasury_per_day(d["daily"]),
        "avg_happiness": float(pigs["happiness"].mean()) if pop else 0.0,
        "unhappy": int((pigs["happiness"] < mayor.LOW_HAPPINESS).sum()) if pop else 0,
        "resources": resource_trends(d),
    }


def _delta(daily: pd.DataFrame, col: str):
    return int(daily[col].iloc[-1] - daily[col].iloc[-2]) if len(daily) >= 2 else None


TOWN_HALL_CSS = """
<style>
.st-key-town_hall { --hall-cream: #fff9ee; --hall-line: #dfd3bd; }
.st-key-town_hall .hall-banner {
  padding: 1rem 1.35rem; border-radius: .85rem; background: #152b39;
  background-image: radial-gradient(ellipse at 96% -50%, #28666a 0, transparent 66%);
  color: #fff9ee; margin: 0 0 .35rem;
}
.st-key-town_hall .hall-banner h1 { color: inherit; font-size: clamp(1.65rem, 3vw, 2.45rem); line-height: 1.08; padding: .18rem 0 .4rem; }
.st-key-town_hall .hall-banner p { margin: 0; letter-spacing: .02em; }
.st-key-town_hall .hall-banner .hall-mode { color: #f6d69c; font-size: .85rem; font-weight: 650; }
.st-key-town_hall [data-testid="stMetric"] { background: var(--hall-cream); border-color: var(--hall-line); border-radius: .75rem; }
.st-key-town_hall [data-testid="stMetricValue"] { font-variant-numeric: tabular-nums; }
.st-key-town_hall .hall-severity { color: #693c13; background: #fae7bc; padding: .13rem .45rem; border-radius: .35rem; font-size: .75rem; font-weight: 700; }
.st-key-town_hall .hall-severity.urgent { color: #743126; background: #f7dcd6; }
.st-key-town_hall .hall-severity.opportunity { color: #284b3a; background: #e0ecdf; }
.st-key-town_hall .hall-alert-title { color: #382d25; font-weight: 750; margin: .35rem 0 .1rem; }
.st-key-town_hall .hall-alert-detail { margin: 0; color: #5c4d3c; font-size: .94rem; }
[data-testid="stAppViewContainer"]:has(.st-key-town_hall) [data-testid="stMainBlockContainer"] { padding-top: 3.25rem; padding-bottom: 2rem; }
[data-testid="stAppViewContainer"]:has(.st-key-town_hall) [data-testid="stSidebar"] > div:first-child { background-color: #172b38; }
[data-testid="stAppViewContainer"]:has(.st-key-town_hall) [data-testid="stSidebar"] :is(p, a, label, small, [data-testid="stSidebarNavLink"] span) { color: #f1eee7; }
[data-testid="stAppViewContainer"]:has(.st-key-town_hall) [data-testid="stSidebarNavLink"][aria-current="page"] { background-color: #1f5558; }
[data-testid="stAppViewContainer"]:has(.st-key-town_hall) [data-testid="stSidebar"] [data-testid="stBaseButton-secondary"],
[data-testid="stAppViewContainer"]:has(.st-key-town_hall) [data-testid="stSidebar"] [data-testid="stBaseButton-secondary"] * { color: #263744 !important; }
.st-key-town_hall [data-testid="stProgress"] [role="progressbar"] > div > div { background-color: #157c73; }
.st-key-town_hall .hall-score { color: #1d554e; font-size: 1.9rem; font-weight: 750; line-height: 1; }
@media (max-width: 650px) {
  .st-key-town_hall .hall-banner { padding: 1rem; }
  .st-key-hall_kpis [data-testid="stHorizontalBlock"] { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; }
  .st-key-hall_kpis [data-testid="stColumn"] { width: auto !important; min-width: 0; }
  .st-key-hall_kpis [data-testid="stMetricValue"] { font-size: clamp(1.03rem, 5vw, 1.6rem); }
}
</style>
"""

SECTIONS = ("Briefing", "Day & taxes", "Manage", "People & jobs", "Housing", "Businesses", "Treasury", "Supplies", "Records")
ALERT_SECTIONS = {
    "The treasury is shrinking": "Treasury",
    "Housing is nearly full": "Housing",
    "Pigs without a home": "Housing",
}


def _banner(info, hall, city) -> None:
    mode = "Demo city · edits enabled" if city["is_demo"] else "Protected city · read-only"
    location = f"Town Hall level {int(hall['level'])} · {hall['district_name']}" if hall else "No Town Hall building"
    st.markdown(TOWN_HALL_CSS, unsafe_allow_html=True)
    st.markdown(
        f'<header class="hall-banner"><p class="hall-mode">{mode}</p>'
        f'<h1>Town Hall · {escape(info["city_name"])}</h1>'
        f'<p>Day {int(info["current_day"])} • {escape(location)}</p></header>',
        unsafe_allow_html=True,
    )


def _summary_tiles(snap, daily) -> None:
    rows = [
        ("Residents", snap["population"], _delta(daily, "population") or None, "Population change between the last two snapshots."),
        ("Pigs with jobs", f"{snap['employed']} / {snap['population']}", None, f"{snap['open_jobs']} open jobs."),
        ("Beds available", max(0, snap["capacity"] - snap["housed"]), None, f"{snap['homeless']} pigs without a home."),
        ("Town treasury", f"{snap['treasury']:,} coins", None, "Current treasury account balance."),
    ]
    for col, (label, value, delta, help_text) in zip(st.columns(4), rows):
        col.metric(label, value, delta, border=True, help=help_text)


def _select_section(key: str, selection: str) -> None:
    st.session_state[key] = selection


def _select_desk(key: str, desk: str) -> None:
    city_id = ui.city()["city_id"]
    st.session_state[f"town_desk_{city_id}"] = desk
    _select_section(key, "Manage")


def _alert_card(alert, index: int, section_key: str, pending: str, snap) -> None:
    severity, style = {"critical": ("Urgent", "urgent"), "warning": ("Needs attention", "warning"),
                       "info": ("Opportunity", "opportunity")}[alert.severity]
    with st.container(border=True):
        st.markdown(
            f'<span class="hall-severity {style}">{severity}</span>'
            f'<h3 class="hall-alert-title">{escape(alert.title)}</h3>'
            f'<p class="hall-alert-detail">{escape(alert.detail)}</p>',
            unsafe_allow_html=True,
        )
        with st.container(horizontal=True, vertical_alignment="center"):
            section = ALERT_SECTIONS.get(alert.title)
            if alert.title == "Pigs without a home" and snap["capacity"] > snap["housed"]:
                section = None
            if alert.page == "analytics" and section is None:
                section = "Supplies"
            if section:
                labels = {"Housing": "Review housing", "Treasury": "Review the treasury", "Supplies": "Plan a restock"}
                st.button(labels[section], key=f"{section_key}_go_{index}", on_click=_select_section, args=(section_key, section))
            elif alert.page in {"guinea-pigs", "buildings", "businesses"}:
                desk = {"guinea-pigs": "Residents & staffing", "buildings": "Construction", "businesses": "Business permits & stock"}[alert.page]
                st.button(alert.action or "Open", key=f"{section_key}_go_{index}", on_click=_select_desk,
                          args=(section_key, desk))
            elif alert.page:
                ui.link(alert.page, alert.action or "Open")
            if alert.question and st.button("Ask the mayor’s assistant", key=f"{section_key}_ask_{index}"):
                st.session_state[pending] = alert.question
                st.switch_page(ui.PAGES["sql-chat"])


def _daily_recap(daily) -> None:
    st.markdown("#### Last recorded change")
    if len(daily) < 2:
        st.caption("A second daily snapshot is needed for a comparison.")
        return
    first, last = daily.iloc[-2], daily.iloc[-1]
    st.caption(f"Day {int(first['game_day'])} → Day {int(last['game_day'])}")
    changes = (("Residents", "population", ""), ("Employed", "employed", ""), ("Treasury", "treasury_coins", " coins"))
    st.markdown("\n".join(f"- **{label}** {int(last[key] - first[key]):+,}{unit}" if last[key] != first[key]
                          else f"- **{label}** steady" for label, key, unit in changes))


def _compact_chart(fig, *, grid_x=False):
    fig.update_layout(height=218, margin=dict(l=12, r=8, t=14, b=18),
                      paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)",
                      font=dict(color="#40524e", size=11),
                      legend=dict(orientation="h", y=-.2, title_text=""))
    fig.update_xaxes(gridcolor="#e5e3d8", showgrid=grid_x)
    fig.update_yaxes(gridcolor="#e5e3d8")
    return fig


def _town_map(buildings, city_id: int) -> None:
    st.markdown("#### District map")
    if buildings.empty:
        st.caption("Building locations appear when the town adds its first building.")
        return
    by_district = buildings.groupby("district_id", sort=False)
    districts = {key: f"{part.iloc[0]['district_name']} · {part.iloc[0]['island_name']}" for key, part in by_district}
    options = sorted(districts, key=lambda key: (-len(by_district.get_group(key)), districts[key]))
    district = st.selectbox("Map district", options, format_func=districts.get, key=f"hall_map_{city_id}", label_visibility="collapsed")
    sites = by_district.get_group(district).copy()
    sites["kind"] = sites["category"].str.capitalize()
    fig = px.scatter(sites, x="grid_x", y="grid_y", color="kind", hover_name="building_name",
                     hover_data={"building_type": True, "level": True, "grid_x": True, "grid_y": True, "kind": False},
                     color_discrete_map={key.capitalize(): color for key, color in CATEGORY_COLORS.items()},
                     labels={"grid_x": "Map column", "grid_y": "Map row", "building_type": "Type", "level": "Level"})
    fig.update_traces(marker=dict(size=12, line=dict(color="#fffdf5", width=1.4)))
    fig.update_xaxes(dtick=1, title=None, range=[sites["grid_x"].min()-1, sites["grid_x"].max()+1])
    fig.update_yaxes(dtick=1, title=None, range=[sites["grid_y"].max()+1, sites["grid_y"].min()-1])
    st.plotly_chart(_compact_chart(fig, grid_x=True), key=f"hall_grid_{city_id}", width="stretch", config={"displayModeBar": False})
    st.caption("One pin per building on the district’s stored grid.")


def _trend_panel(daily, city_id: int) -> None:
    st.markdown("#### Population and jobs")
    if daily.empty:
        st.caption("Trends appear after the first daily snapshot.")
        return
    days = daily.tail(14)
    fig = px.line(days, x="game_day", y=["population", "employed"], markers=True,
                  color_discrete_sequence=["#177b73", "#ad6e28"],
                  labels={"game_day": "Simulation day", "value": "Pigs"})
    fig.for_each_trace(lambda trace: trace.update(name={"population": "Residents", "employed": "Employed"}[trace.name]))
    fig.update_yaxes(rangemode="tozero", dtick=1 if days["population"].max() < 8 else None)
    fig.update_xaxes(dtick=1, title=None)
    st.plotly_chart(_compact_chart(fig), key=f"hall_trend_{city_id}", width="stretch", config={"displayModeBar": False})
    st.caption(f"Days {int(days.iloc[0]['game_day'])}–{int(days.iloc[-1]['game_day'])} · recorded snapshots")


def _district_overview(city_id: int) -> None:
    st.subheader("District overview")
    districts = _frame("""SELECT district_name AS district, island_name AS island, population AS residents, building_count AS buildings
                          FROM v_districts WHERE city_id = :city ORDER BY population DESC, district_name""",
                       {"city": city_id}, ["residents", "buildings"])
    if districts.empty:
        st.caption("Districts will appear here once this city creates them.")
        return
    st.dataframe(districts, hide_index=True, width="stretch", height=255, column_config={
        "district": "District", "island": "Island", "residents": "Residents", "buildings": "Buildings",
    })


def _operations_metrics(d, snap, city_id):
    st.subheader("Operating indicators")
    counters = db.one("""SELECT COUNT(*) AS products, COALESCE(SUM(p.stock_qty = 0), 0) AS stockouts
                         FROM products p JOIN v_businesses b ON b.business_id = p.business_id
                         WHERE b.city_id = :city""", {"city": city_id})
    pigs, businesses, sites = d["pigs"], d["biz"], d["buildings"]
    low_health = int((pigs["health"] < 60).sum()) if not pigs.empty else 0
    visits = int(businesses["customer_visits"].sum()) if not businesses.empty else 0
    services = int((sites["category"] == "civic").sum()) if not sites.empty else 0
    resources_low = sum(r["quantity"] <= 0 or (
        (days := mayor.runway_days(r["quantity"], r["net_per_day"])) is not None and days < mayor.RUNWAY_WARN_DAYS
    ) for r in snap["resources"])
    data = (
        ("Unfilled jobs", snap["open_jobs"], "Open positions at businesses in this city."),
        ("Residents without homes", snap["homeless"], "Residents with no assigned household."),
        ("Pigs below 60 health", low_health, "Health scores range from 0 to 100."),
        ("Civic buildings", services, "Built sites in the civic category."),
        ("Businesses losing money", len(snap["losing"]), "Businesses with negative recorded profit."),
        ("Products out of stock", f"{counters['stockouts']} / {counters['products']}", "Products with zero inventory."),
        ("Recorded customer visits", visits, "All recorded visits, including visits without a purchase."),
        ("Supplies running low", f"{resources_low} / {len(snap['resources'])}", "Tracked resources at zero or under a week of supply at recent usage."),
    )
    for row in (data[:4], data[4:]):
        for col, (label, value, help_text) in zip(st.columns(4), row):
            col.metric(label, value, border=True, help=help_text)


def _briefing(d, snap, score, found, user, city, section_key: str) -> None:
    city_id = city["city_id"]
    grid = st.columns([1.12, 1.1, .82], gap="small", border=True)
    with grid[0]:
        _town_map(d["buildings"], city_id)
    with grid[1]:
        _trend_panel(d["daily"], city_id)
    with grid[2]:
        st.markdown("#### Town health")
        if not snap["population"] and d["daily"].empty:
            st.caption("Waiting for the first residents or daily snapshot.")
        else:
            st.markdown(f'<span class="hall-score">{score["overall"]}</span> / 100 · **{score["label"]}**', unsafe_allow_html=True)
            for label, value in score["parts"].items():
                st.progress(value, text=f"{label} · {value}/100")
        with st.expander("Scoring and thresholds"):
            st.markdown(HOW_IT_WORKS)
    left, right = st.columns([1.22, 1], gap="medium")
    with left:
        st.subheader("Priority queue")
        if city["is_demo"]:
            st.button("Set taxes or advance the day", key=f"{section_key}_clock", on_click=_select_section,
                      args=(section_key, "Day & taxes"))
        needs = [a for a in found if a.severity != "good"]
        if not needs:
            st.success("No alerts for the indicators with data." if snap["population"] else "This town is just getting started.")
        pending = f"pending_question_chat_{user.player_id}_{city_id}"
        for index, alert in enumerate(needs[:3]):
            _alert_card(alert, index, section_key, pending, snap)
        if len(needs) > 3:
            with st.expander(f"See {len(needs) - 3} more alerts"):
                for index, alert in enumerate(needs[3:], 3):
                    _alert_card(alert, index, section_key, pending, snap)
        if not snap["population"]:
            ui.link("guinea-pigs", "Open the resident register")
    with right:
        _district_overview(city_id)
        with st.container(border=True):
            _daily_recap(d["daily"])
    _operations_metrics(d, snap, city_id)


def _housing_decision(d, snap, user, city) -> None:
    st.subheader("Review a housing expansion")
    city_id = city["city_id"]
    ui.flash(f"hall_housing_{city_id}")
    writable = bool(city["is_demo"]) and auth.can(user, "update")
    if not writable:
        st.caption("You can compare upgrades here. Approval is available in demo cities.")
    homes = d["buildings"]
    if homes.empty:
        st.info("There are no homes to upgrade yet.")
        return
    candidates = homes[(homes["category"] == "home") & (homes["housing_capacity"] > 0) & (homes["level"] < homes["max_level"])]
    if candidates.empty:
        st.info("No home can be expanded another level.")
        return
    options = {int(home["building_id"]): home for home in candidates.to_dict("records")}
    selection = st.selectbox("Home to expand", options, format_func=lambda k: f"{options[k]['building_name']} · {options[k]['district_name']}",
                             key=f"hall_home_{city_id}")
    home = options[selection]
    level = int(home["level"])
    cost, added = int(home["base_cost"]) * level, int(home["base_housing_capacity"])
    city_beds_after = snap["capacity"] + added
    shortfall = max(0, snap["population"] - city_beds_after)
    a, b, c = st.columns(3)
    a.metric("Upgrade cost", f"{cost:,} coins", border=True)
    b.metric("Beds after approval", city_beds_after, f"+{added}", border=True)
    if snap["treasury"] >= cost:
        c.metric("Treasury after approval", f"{snap['treasury'] - cost:,} coins", border=True)
    else:
        c.metric("Budget short by", f"{cost - snap['treasury']:,} coins", border=True)
    st.caption(f"Level {level} → {level + 1} · {shortfall} beds short after expansion. Residents can be assigned on the Guinea pigs page.")
    if st.button("Approve housing upgrade", type="primary", disabled=not writable or snap["treasury"] < cost,
                 key=f"hall_approve_{city_id}_{selection}_{level}"):
        ui.attempt(lambda: crud.update_building(user, city_id, selection, None, True, expected_level=level),
                   f"hall_housing_{city_id}", f"Housing upgrade approved. {added} beds added.")


def page() -> None:
    user, city = ui.user(), ui.city()
    city_id = city["city_id"]
    auth.require(user, "read", city_id)
    d = load(city_id)
    daily = d["daily"]
    snap = snapshot(d)
    score, found = mayor.scores(snap), mayor.alerts(snap)
    key = f"hall_section_{city_id}"
    with st.container(key="town_hall", gap="small"):
        _banner(d["info"], d["hall"], city)
        with st.container(key="hall_kpis"):
            _summary_tiles(snap, daily)
        section = st.segmented_control("Town Hall section", SECTIONS, key=key, default="Briefing", required=True,
                                       label_visibility="collapsed", width="stretch")
        if section == "Briefing":
            _briefing(d, snap, score, found, user, city, key)
        elif section == "Day & taxes":
            day.page(user, city, int(d["info"]["current_day"]))
        elif section == "Manage":
            town_operations.manage(user, city)
        else:
            _section(section, d, snap, user, city)


def _section(section, d, snap, user, city) -> None:
    daily, city_id = d["daily"], city["city_id"]
    if section == "People & jobs":
        pigs = d["pigs"]
        left, right = st.columns(2)
        if not daily.empty:
            left.plotly_chart(px.line(daily, x="game_day", y=["population", "employed"], markers=True, title="Population and jobs over time",
                                      labels={"game_day": "Day", "value": "Guinea pigs", "variable": ""}), width="stretch", key="people_trend")
        if not pigs.empty:
            right.plotly_chart(px.histogram(pigs, x="happiness", nbins=10, title="How happy are the pigs?", labels={"happiness": "Happiness", "count": "Pigs"}).update_layout(yaxis_title="Pigs"),
                               width="stretch", key="happiness_hist")
            who = st.radio("Show", ["Everyone", "Without a job", "Without a home", "Unhappy"], horizontal=True, key="pig_filter")
            view = {"Everyone": pigs, "Without a job": pigs[pigs["employment_status"] == "unemployed"], "Without a home": pigs[pigs["home_building"].isna()],
                    "Unhappy": pigs[pigs["happiness"] < mayor.LOW_HAPPINESS]}[who]
            st.dataframe(view, hide_index=True, width="stretch", column_config={
                "happiness": st.column_config.ProgressColumn("happiness", min_value=0, max_value=100, format="%d"),
                "health": st.column_config.ProgressColumn("health", min_value=0, max_value=100, format="%d")})
            _csv("Download this list (CSV)", view, "guinea_pigs.csv")

    if section == "Housing":
        _housing_decision(d, snap, user, city)
        bld = d["buildings"]
        homes = bld[bld["housing_capacity"] > 0] if not bld.empty else bld
        if homes.empty:
            st.info("This city has no homes yet.")
        else:
            by_district = homes.groupby("district_name", as_index=False)[["housing_capacity", "residents"]].sum().melt("district_name", var_name="what", value_name="spaces")
            by_district["what"] = by_district["what"].map({"housing_capacity": "capacity", "residents": "residents"})
            st.plotly_chart(px.bar(by_district, x="district_name", y="spaces", color="what", barmode="group", title="Housing by district: residents vs. capacity",
                                   labels={"district_name": "District", "spaces": "Guinea pigs", "what": ""}), width="stretch", key="housing_district")
            homes = homes.assign(occupancy=(100 * homes["residents"] / homes["housing_capacity"]).round(0))
            st.dataframe(homes[["building_name", "building_type", "district_name", "level", "housing_capacity", "residents", "available_housing", "occupancy"]], hide_index=True, width="stretch",
                         column_config={"occupancy": st.column_config.ProgressColumn("occupancy %", min_value=0, max_value=100, format="%d")})
        st.markdown("**Everything built**")
        st.dataframe(bld, hide_index=True, width="stretch")
        _csv("Download all buildings (CSV)", bld, "buildings.csv")
        districts = _frame("SELECT district_name, district_type, island_name, building_count, population FROM v_districts WHERE city_id = :city ORDER BY island_name, district_name",
                           {"city": city_id}, ["building_count", "population"])
        if not districts.empty:
            st.markdown("**Districts**")
            st.dataframe(districts, hide_index=True, width="stretch")

    if section == "Businesses":
        b = d["biz"]
        if b.empty:
            st.info("This city has no businesses yet.")
        else:
            b = b.assign(result=["profit" if v >= 0 else "loss" for v in b["profit_coins"]])
            st.plotly_chart(px.bar(b.sort_values("profit_coins"), x="profit_coins", y="business_name", orientation="h", color="result",
                                   color_discrete_map={"profit": GOOD, "loss": BAD}, title="Profit by business (revenue − expenses, all days)",
                                   labels={"profit_coins": "Coins", "business_name": ""}), width="stretch", key="biz_profit")
            left, right = st.columns(2)
            left.plotly_chart(px.pie(b.groupby("industry", as_index=False)["revenue_coins"].sum(), names="industry", values="revenue_coins", title="Where the revenue comes from", hole=0.45),
                              width="stretch", key="biz_mix")
            right.plotly_chart(px.scatter(b, x="customer_visits", y="revenue_coins", size=b["employees"].clip(lower=1), color="industry", hover_name="business_name",
                                          title="Customers vs. revenue (bubble = staff)", labels={"customer_visits": "Customer visits", "revenue_coins": "Revenue"}), width="stretch", key="biz_scatter")
            st.dataframe(b.drop(columns="result"), hide_index=True, width="stretch")
            _csv("Download businesses (CSV)", b.drop(columns="result"), "businesses.csv")

    if section == "Treasury":
        left, right = st.columns(2)
        if not daily.empty:
            left.plotly_chart(px.line(daily, x="game_day", y="treasury_coins", markers=True, title="City treasury at the end of each day",
                                      labels={"game_day": "Day", "treasury_coins": "Coins"}), width="stretch", key="money_treasury")
        flows = _frame("""SELECT game_day, txn_type,
                            SUM(CASE WHEN paid_to_kind = 'treasury' THEN amount_coins ELSE 0 END) -
                            SUM(CASE WHEN paid_by_kind = 'treasury' THEN amount_coins ELSE 0 END) AS coins
                            FROM v_transactions WHERE city_id = :city
                            AND (paid_by_kind = 'treasury' OR paid_to_kind = 'treasury')
                            GROUP BY game_day, txn_type ORDER BY game_day""", {"city": city_id}, ["coins"])
        if not flows.empty:
            right.plotly_chart(px.bar(flows, x="game_day", y="coins", color="txn_type", barmode="relative",
                                      title="Treasury income and spending",
                                      labels={"game_day": "Simulation day", "coins": "Net coins", "txn_type": "Type"}),
                              width="stretch", key="money_flows")
        town_operations.business_grant(user, city, snap)
        st.markdown("**Recent money movements**")
        st.dataframe(d["recent"], hide_index=True, width="stretch")
        _csv("Download recent movements (CSV)", d["recent"], "recent_transactions.csv")

    if section == "Supplies":
        trends = resource_trends(d)
        if not trends:
            st.info("No resources are tracked for this city.")
        else:
            cols = st.columns(len(trends))
            for col, r in zip(cols, trends):
                days = mayor.runway_days(r["quantity"], r["net_per_day"])
                col.metric(r["resource"], f"{r['quantity']:g} {r['unit']}", f"{r['net_per_day']:+.1f} a day" if r["net_per_day"] is not None else None,
                           help="Net change per day over the last 3 recorded days" + (f"; about {days:.0f} day(s) of supply at this rate" if days is not None else ""))
        town_operations.buy_supplies(user, city, snap)
        if not d["moves"].empty:
            st.plotly_chart(px.line(d["moves"], x="game_day", y="quantity", color="resource_name", line_dash="movement_type", markers=True,
                                    title="Made and used each day", labels={"game_day": "Day", "quantity": "Units", "resource_name": "Resource", "movement_type": ""}),
                            width="stretch", key="res_moves")
            _csv("Download resource movements (CSV)", d["moves"], "resource_movements.csv")

    if section == "Records":
        sets = {"Guinea pigs": ("guinea_pigs.csv", d["pigs"]), "Buildings": ("buildings.csv", d["buildings"]), "Businesses": ("businesses.csv", d["biz"]),
                "Districts": ("districts.csv", None), "Money ledger": ("ledger.csv", None),
                "Resource stocks": ("resource_stocks.csv", d["stocks"]), "Resource movements": ("resource_movements.csv", d["moves"]), "Daily history": ("daily_history.csv", daily)}
        choice = st.selectbox("Record book", list(sets), key=f"record_book_{city_id}")
        name, frame = sets[choice]
        if choice == "Money ledger":
            frame = _frame("""SELECT transaction_id, game_day AS day, txn_type AS type, amount_coins AS coins, paid_by, paid_to, memo
                            FROM v_transactions WHERE city_id = :city ORDER BY game_day DESC, transaction_id DESC""", {"city": city_id})
        elif choice == "Districts":
            frame = _frame("""SELECT district_name, district_type, island_name, building_count, population
                              FROM v_districts WHERE city_id = :city ORDER BY island_name, district_name""", {"city": city_id})
        st.caption(f"{len(frame)} record(s)")
        st.dataframe(frame, hide_index=True, width="stretch")
        _csv(f"Download {choice} (CSV)", frame, name)
        ui.link("database", "Open database explorer", "🗂️")
