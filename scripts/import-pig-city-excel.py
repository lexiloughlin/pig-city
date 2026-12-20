#!/usr/bin/env python3
"""Audit and preview the Pig City Excel workbooks without mutating game state."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Iterable

from openpyxl import load_workbook


HEADER_ROW = 4
EXPECTED_SHEETS = {
    "Grocery_Inventory.xlsx": ("Inventory", "Summary"),
    "Pig_City_Product_Catalog.xlsx": ("Stores", "Products", "Guide"),
    "Pig_City_Supply_Chain.xlsx": ("Dispatch", "Recipes", "Inputs", "Runs", "Guide"),
    "Pig_City_Citizens.xlsx": ("Profile", "Citizens", "Homes", "Jobs", "Relationships", "Favorites", "Shops"),
}


def normalize(value):
    if value is None:
        return None
    if isinstance(value, str):
        value = " ".join(value.strip().split())
        return value or None
    return value


def normalized_name(value):
    value = normalize(value)
    return re.sub(r"[^a-z0-9]+", "", str(value).lower()) if value else ""


def worksheet_rows(workbook, sheet_name):
    sheet = workbook[sheet_name]
    headers = [normalize(sheet.cell(HEADER_ROW, column).value) for column in range(1, sheet.max_column + 1)]
    rows = []
    for row_number in range(HEADER_ROW + 1, sheet.max_row + 1):
        values = [normalize(sheet.cell(row_number, column).value) for column in range(1, sheet.max_column + 1)]
        if not any(values):
            continue
        row = {headers[index]: values[index] for index in range(len(headers)) if headers[index]}
        row["_row"] = row_number
        rows.append(row)
    return headers, rows


def duplicate_ids(rows, id_column):
    counts = Counter(row.get(id_column) for row in rows if row.get(id_column))
    return [{"id": key, "count": count} for key, count in sorted(counts.items()) if count > 1]


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def sql_value(value):
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    return "'" + str(value).replace("'", "''").replace("\n", " ") + "'"


def sql_insert(table, columns, rows, conflict_clause=""):
    if not rows:
        return ""
    lines = [f"insert into public.{table} ({', '.join(columns)}) values"]
    for index, row in enumerate(rows):
        suffix = "," if index + 1 < len(rows) else f"{conflict_clause};"
        values = ", ".join(sql_value(row.get(column) if column in row else None) for column in columns)
        lines.append(f"  ({values}){suffix}")
    return "\n".join(lines) + "\n"


def citizen_seed_migration(input_dir: Path, output_path: Path):
    workbook = load_workbook(input_dir / "Pig_City_Citizens.xlsx", read_only=False, data_only=True)

    _, homes = worksheet_rows(workbook, "Homes")
    _, citizens = worksheet_rows(workbook, "Citizens")
    _, jobs = worksheet_rows(workbook, "Jobs")
    _, relationships = worksheet_rows(workbook, "Relationships")
    _, favorites = worksheet_rows(workbook, "Favorites")
    _, shops = worksheet_rows(workbook, "Shops")

    citizen_ids = {row["Citizen ID"] for row in citizens if row.get("Citizen ID")}
    home_ids = {row["Home ID"] for row in homes if row.get("Home ID")}
    shop_ids = {row["Store ID"] for row in shops if row.get("Store ID")}
    missing_home = sorted({row["Home ID"] for row in citizens if row.get("Home ID") and row["Home ID"] not in home_ids})
    missing_jobs = sorted({row["Citizen ID"] for row in jobs if row.get("Citizen ID") and row["Citizen ID"] not in citizen_ids})
    missing_shops = sorted({row["Store ID"] for row in jobs if row.get("Store ID") and row["Store ID"] not in shop_ids})
    if missing_home or missing_jobs or missing_shops:
        raise ValueError(
            f"Citizen workbook relationships are incomplete: homes={missing_home[:10]}, "
            f"job citizens={missing_jobs[:10]}, job stores={missing_shops[:10]}"
        )

    household_rows = [{
        "external_id": row["Home ID"],
        "district": row.get("District"),
        "address": row.get("Address"),
        "building": row.get("Building"),
        "household_name": row.get("Household"),
        "rent_per_week_coins": int(row["Rent / week"] or 0),
        "residents": int(row["Residents"] or 0),
        "source_row": row["_row"],
    } for row in homes]

    citizen_rows = [{
        "external_id": row["Citizen ID"],
        "display_name": row["Name"],
        "age": int(row["Age"] or 0),
        "stage": row["Stage"],
        "birthday": row.get("Birthday"),
        "breed": row.get("Breed"),
        "coat": row.get("Coat"),
        "trait_one": row.get("Trait 1"),
        "trait_two": row.get("Trait 2"),
        "hobby": row.get("Hobby"),
        "source_home_external_id": row.get("Home ID"),
        "district": row.get("District"),
        "home_role": row.get("Home role"),
        "weekly_pay_coins": int(row["Weekly pay"] or 0),
        "active": False,
        "source_row": row["_row"],
    } for row in citizens]

    job_rows = []
    for index, row in enumerate(jobs, start=1):
        citizen_id = row.get("Citizen ID")
        if not citizen_id or citizen_id not in citizen_ids:
            continue
        job_rows.append({
            "external_id": f"J{index:04d}",
            "citizen_external_id": citizen_id,
            "store_external_id": row.get("Store ID"),
            "workplace": row.get("Workplace"),
            "job_title": row.get("Job"),
            "shift": row.get("Shift"),
            "pay_per_week_coins": int(row["Pay / week"] or 0),
            "source_row": row["_row"],
        })

    relationship_pairs = set()
    relationship_rows = []
    for row in relationships:
        first = row.get("First ID")
        second = row.get("Second ID")
        if not first or not second or first == second or first not in citizen_ids or second not in citizen_ids:
            continue
        pair = tuple(sorted((first, second)))
        if pair in relationship_pairs:
            continue
        relationship_pairs.add(pair)
        relationship_rows.append({
            "first_external_id": pair[0],
            "second_external_id": pair[1],
            "relationship_type": row["Relationship"],
            "bond_score": int(row["Bond score"] or 0),
            "source_row": row["_row"],
        })

    favorite_rows = []
    for row in favorites:
        citizen_id = row.get("Citizen ID")
        priority = row.get("Priority")
        if not citizen_id or citizen_id not in citizen_ids:
            continue
        priority_label = str(priority).strip() if priority is not None else "Unspecified"
        priority_number = {"Quality": 1, "Local": 2, "Value": 3}.get(priority_label, 4)
        favorite_rows.append({
            "citizen_external_id": citizen_id,
            "product_external_id": row.get("Product ID"),
            "favorite_item": row.get("Favorite item"),
            "store_external_id": row.get("Store ID"),
            "shop": row.get("Shop"),
            "price": row.get("Price"),
            "priority": priority_number,
            "priority_label": priority_label,
            "hangout": row.get("Hangout"),
            "source_row": row["_row"],
        })

    special_names = ("Mochi Pinebloom", "Poki Pinewood", "Miso Nutmegwood", "Toki Sunbank", "Emma Winterwood")
    match_rows = []
    for row in citizens:
        if row.get("Name") in special_names:
            match_rows.append({
                "citizen_external_id": row["Citizen ID"],
                "existing_pig_tracking_id": None,
                "match_name": row["Name"].split()[0],
                "match_reason": "Workbook workbook name match; existing stable UUID requires live-save verification",
                "verified": False,
                "checked_at": None,
            })

    household_columns = [
        "external_id", "district", "address", "building", "household_name",
        "rent_per_week_coins", "residents", "source_row",
    ]
    citizen_columns = [
        "external_id", "display_name", "age", "stage", "birthday", "breed", "coat",
        "trait_one", "trait_two", "hobby", "source_home_external_id", "district",
        "home_role", "weekly_pay_coins", "active", "source_row",
    ]
    job_columns = [
        "external_id", "citizen_external_id", "store_external_id", "workplace",
        "job_title", "shift", "pay_per_week_coins", "source_row",
    ]
    relationship_columns = [
        "first_external_id", "second_external_id", "relationship_type", "bond_score", "source_row",
    ]
    favorite_columns = [
        "citizen_external_id", "product_external_id", "favorite_item", "store_external_id",
        "shop", "price", "priority", "priority_label", "hangout", "source_row",
    ]
    match_columns = [
        "citizen_external_id", "existing_pig_tracking_id", "match_name",
        "match_reason", "verified", "checked_at",
    ]

    parts = [
        "-- Generated from Pig_City_Citizens.xlsx. The pool is inactive and does not spawn citizens.",
        "-- Re-running this migration file is safe only through the idempotent conflict clauses below.",
        "begin;",
        sql_insert(
            "excel_citizen_households", household_columns, household_rows,
            " on conflict (external_id) do update set district=excluded.district, address=excluded.address, building=excluded.building, household_name=excluded.household_name, rent_per_week_coins=excluded.rent_per_week_coins, residents=excluded.residents, source_row=excluded.source_row",
        ),
        sql_insert(
            "excel_citizen_pool", citizen_columns, citizen_rows,
            " on conflict (external_id) do update set display_name=excluded.display_name, age=excluded.age, stage=excluded.stage, birthday=excluded.birthday, breed=excluded.breed, coat=excluded.coat, trait_one=excluded.trait_one, trait_two=excluded.trait_two, hobby=excluded.hobby, source_home_external_id=excluded.source_home_external_id, district=excluded.district, home_role=excluded.home_role, weekly_pay_coins=excluded.weekly_pay_coins, source_row=excluded.source_row",
        ),
        sql_insert(
            "excel_citizen_jobs", job_columns, job_rows,
            " on conflict (external_id) do update set citizen_external_id=excluded.citizen_external_id, store_external_id=excluded.store_external_id, workplace=excluded.workplace, job_title=excluded.job_title, shift=excluded.shift, pay_per_week_coins=excluded.pay_per_week_coins, source_row=excluded.source_row",
        ),
        sql_insert(
            "excel_citizen_relationships", relationship_columns, relationship_rows,
            " on conflict (first_external_id, second_external_id) do update set relationship_type=excluded.relationship_type, bond_score=excluded.bond_score, source_row=excluded.source_row",
        ),
        sql_insert(
            "excel_citizen_favorites", favorite_columns, favorite_rows,
            " on conflict (citizen_external_id, priority) do update set product_external_id=excluded.product_external_id, favorite_item=excluded.favorite_item, store_external_id=excluded.store_external_id, shop=excluded.shop, price=excluded.price, priority_label=excluded.priority_label, hangout=excluded.hangout, source_row=excluded.source_row",
        ),
        sql_insert(
            "excel_citizen_existing_matches", match_columns, match_rows,
            " on conflict (citizen_external_id) do update set match_name=excluded.match_name, match_reason=excluded.match_reason",
        ),
        "commit;",
    ]
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text("\n".join(parts).replace(";\n\n;", ";\n").rstrip() + "\n")
    return {
        "households": len(household_rows),
        "citizens": len(citizen_rows),
        "jobs": len(job_rows),
        "relationships": len(relationship_rows),
        "favorites": len(favorite_rows),
        "special_matches": len(match_rows),
    }


def first(rows, predicate):
    return next((row for row in rows if predicate(row)), None)


def audit(input_dir: Path):
    report = {
        "workbooks": {},
        "derived_metrics": {},
        "warnings": [],
        "vertical_slice": {},
    }

    workbooks = {}
    for filename, sheet_names in EXPECTED_SHEETS.items():
        path = input_dir / filename
        if not path.exists():
            report["warnings"].append({"kind": "missing_workbook", "file": filename})
            continue
        workbook = load_workbook(path, read_only=False, data_only=True)
        workbooks[filename] = (workbook, path)
        actual_sheets = workbook.sheetnames
        missing_sheets = [name for name in sheet_names if name not in actual_sheets]
        unexpected_sheets = [name for name in actual_sheets if name not in sheet_names]
        report["workbooks"][filename] = {
            "sha256": sha256(path),
            "bytes": path.stat().st_size,
            "sheets": {},
            "missing_sheets": missing_sheets,
            "unexpected_sheets": unexpected_sheets,
        }
        for sheet_name in actual_sheets:
            headers, rows = worksheet_rows(workbook, sheet_name)
            report["workbooks"][filename]["sheets"][sheet_name] = {
                "columns": headers,
                "rows": len(rows),
            }

    # Required workbook overlap and normalization checks.
    if "Pig_City_Product_Catalog.xlsx" in workbooks:
        workbook, _ = workbooks["Pig_City_Product_Catalog.xlsx"]
        _, stores = worksheet_rows(workbook, "Stores")
        _, products = worksheet_rows(workbook, "Products")
        report["vertical_slice"]["business_count"] = len(stores)
        report["vertical_slice"]["product_count"] = len(products)
        report["workbooks"]["Pig_City_Product_Catalog.xlsx"]["duplicate_store_ids"] = duplicate_ids(stores, "Store ID")
        report["workbooks"]["Pig_City_Product_Catalog.xlsx"]["duplicate_product_ids"] = duplicate_ids(products, "Product ID")

    if "Pig_City_Citizens.xlsx" in workbooks:
        workbook, _ = workbooks["Pig_City_Citizens.xlsx"]
        _, citizens = worksheet_rows(workbook, "Citizens")
        _, homes = worksheet_rows(workbook, "Homes")
        _, jobs = worksheet_rows(workbook, "Jobs")
        _, relationships = worksheet_rows(workbook, "Relationships")
        _, favorites = worksheet_rows(workbook, "Favorites")
        _, shops = worksheet_rows(workbook, "Shops")
        citizen_ids = {row["Citizen ID"] for row in citizens if row.get("Citizen ID")}
        home_ids = {row["Home ID"] for row in homes if row.get("Home ID")}
        store_ids = {row["Store ID"] for row in shops if row.get("Store ID")}
        report["workbooks"]["Pig_City_Citizens.xlsx"]["duplicate_citizen_ids"] = duplicate_ids(citizens, "Citizen ID")
        report["workbooks"]["Pig_City_Citizens.xlsx"]["duplicate_home_ids"] = duplicate_ids(homes, "Home ID")
        report["workbooks"]["Pig_City_Citizens.xlsx"]["missing_home_ids"] = sorted({
            row["Home ID"] for row in citizens if row.get("Home ID") and row["Home ID"] not in home_ids
        })
        report["workbooks"]["Pig_City_Citizens.xlsx"]["missing_job_citizen_ids"] = sorted({
            row["Citizen ID"] for row in jobs if row.get("Citizen ID") and row["Citizen ID"] not in citizen_ids
        })
        report["workbooks"]["Pig_City_Citizens.xlsx"]["missing_job_store_ids"] = sorted({
            row["Store ID"] for row in jobs if row.get("Store ID") and row["Store ID"] not in store_ids
        })
        report["workbooks"]["Pig_City_Citizens.xlsx"]["population_pool"] = len(citizens)
        report["workbooks"]["Pig_City_Citizens.xlsx"]["household_count"] = len(homes)
        report["workbooks"]["Pig_City_Citizens.xlsx"]["job_count"] = len(jobs)
        report["workbooks"]["Pig_City_Citizens.xlsx"]["relationship_count"] = len(relationships)
        report["workbooks"]["Pig_City_Citizens.xlsx"]["favorite_count"] = len(favorites)
        name_counts = Counter(normalized_name(row.get("Name")) for row in citizens if row.get("Name"))
        report["workbooks"]["Pig_City_Citizens.xlsx"]["duplicate_normalized_names"] = [
            {"name": name, "count": count}
            for name, count in sorted(name_counts.items()) if count > 1
        ]
        special_names = ("Mochi Pinebloom", "Poki Pinewood", "Miso Nutmegwood",
                         "Toki Sunbank", "Emma Winterwood")
        report["workbooks"]["Pig_City_Citizens.xlsx"]["existing_special_matches"] = [
            {
                "citizen_id": row.get("Citizen ID"),
                "name": row.get("Name"),
                "matched_existing_name": row.get("Name").split()[0],
                "status": "review_required",
            }
            for row in citizens if row.get("Name") in special_names
        ]

    if "Grocery_Inventory.xlsx" in workbooks:
        workbook, _ = workbooks["Grocery_Inventory.xlsx"]
        _, grocery = worksheet_rows(workbook, "Inventory")
        grocery_names = {normalized_name(row.get("Food")) for row in grocery if row.get("Food")}
        report["workbooks"]["Grocery_Inventory.xlsx"]["grocery_product_count"] = len(grocery)
        if "Pig_City_Product_Catalog.xlsx" in workbooks:
            catalog_workbook, _ = workbooks["Pig_City_Product_Catalog.xlsx"]
            _, catalog = worksheet_rows(catalog_workbook, "Products")
            catalog_names = {normalized_name(row.get("Product")) for row in catalog if row.get("Product")}
            overlap = sorted(grocery_names & catalog_names)
            report["derived_metrics"]["grocery_universal_name_overlap"] = {
                "count": len(overlap),
                "examples": overlap[:40],
            }

    if "Pig_City_Supply_Chain.xlsx" in workbooks:
        workbook, _ = workbooks["Pig_City_Supply_Chain.xlsx"]
        _, recipes = worksheet_rows(workbook, "Recipes")
        _, inputs = worksheet_rows(workbook, "Inputs")
        _, runs = worksheet_rows(workbook, "Runs")
        _, dispatch = worksheet_rows(workbook, "Dispatch")
        report["workbooks"]["Pig_City_Supply_Chain.xlsx"]["duplicate_recipe_ids"] = duplicate_ids(recipes, "Recipe")
        report["workbooks"]["Pig_City_Supply_Chain.xlsx"]["duplicate_run_product_ids"] = duplicate_ids(runs, "Product ID")

        cupcake = first(runs, lambda row: row.get("Product ID") == "P01511")
        recipe = first(recipes, lambda row: row.get("Recipe") == "R018")
        route = first(dispatch, lambda row: row.get("Route") == "S002-FOOD")
        ingredients = [row for row in inputs if row.get("Recipe") == "R018"]
        report["vertical_slice"] = {
            **report["vertical_slice"],
            "cupcake": cupcake,
            "recipe": recipe,
            "route": route,
            "ingredients": ingredients,
        }

    return report


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input-dir", default="data/excel")
    parser.add_argument("--report", default="data/import/pig-city-excel-audit.json")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--generate-citizen-migration", action="store_true")
    args = parser.parse_args()

    input_dir = Path(args.input_dir)
    report = audit(input_dir)
    report_path = Path(args.report)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    result = {
        "dry_run": args.dry_run,
        "report": str(report_path),
        "workbooks": len(report["workbooks"]),
        "warnings": len(report["warnings"]),
        "vertical_slice": report["vertical_slice"],
    }
    if args.generate_citizen_migration:
        seed = citizen_seed_migration(
            input_dir,
            Path("supabase/migrations/20261222001000_excel_citizen_population_seed.sql"),
        )
        result["citizen_seed"] = seed
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
