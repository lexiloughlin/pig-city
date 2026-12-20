#!/usr/bin/env python3
"""Generate the Pig City grocery catalog from Grocery_Inventory.xlsx, using only the Python standard library."""

import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
import unicodedata
from xml.etree import ElementTree as ET
from zipfile import ZipFile


MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PACKAGE_REL = "http://schemas.openxmlformats.org/package/2006/relationships"
SHEET = "Inventory"
FIRST_ROW = 5
LAST_ROW = 1514
OUT = Path(__file__).resolve().parents[1] / "assets/js/grocery-catalog.js"

# Fictional Pig City configuration only. The workbook has no prices, supplier costs,
# on-hand quantities, reorder values or nutritional data for these products.
# Values are icon, coins, opening quantity, reorder threshold, game meal and joy boosts.
RULES = {
    "Produce": ("🍎", 3, 12, 4, 8, 3),
    "Meat & poultry": ("🥩", 10, 6, 2, 14, 3),
    "Seafood": ("🐟", 12, 6, 2, 14, 3),
    "Dairy & eggs": ("🥛", 5, 10, 3, 8, 3),
    "Plant-based foods": ("🌱", 6, 8, 3, 10, 4),
    "Bakery": ("🍞", 4, 10, 3, 8, 5),
    "Deli & meals": ("🥪", 8, 8, 3, 16, 5),
    "Frozen foods": ("🧊", 7, 8, 3, 10, 4),
    "Grains & pasta": ("🍚", 4, 10, 3, 8, 2),
    "Canned & jarred": ("🥫", 4, 10, 3, 6, 3),
    "Sauces & oils": ("🫙", 5, 8, 3, 0, 2),
    "Baking & spices": ("🧂", 3, 10, 3, 0, 2),
    "Breakfast & spreads": ("🥣", 4, 10, 3, 8, 4),
    "Snacks": ("🍿", 3, 12, 4, 5, 5),
    "Cookies & candy": ("🍪", 2, 12, 4, 3, 6),
    "Beverages": ("🧃", 3, 12, 4, 0, 4),
    "Baby & toddler": ("🍼", 6, 8, 3, 6, 3),
}


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def qname(namespace, local):
    return f"{{{namespace}}}{local}"


def rich_text(node):
    return "".join(text.text or "" for text in node.iter(qname(MAIN, "t")))


def resolve_sheet(archive):
    workbook = ET.fromstring(archive.read("xl/workbook.xml"))
    sheet = next((s for s in workbook.iter(qname(MAIN, "sheet")) if s.get("name") == SHEET), None)
    if sheet is None:
        raise ValueError(f"Required sheet {SHEET!r} is missing")
    rel_id = sheet.get(qname(REL, "id"))
    relations = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
    relation = next((r for r in relations.iter(qname(PACKAGE_REL, "Relationship")) if r.get("Id") == rel_id), None)
    if relation is None:
        raise ValueError(f"Required relationship for {SHEET!r} is missing")
    target = relation.attrib["Target"]
    return target.lstrip("/") if target.startswith("/") else posixpath.normpath(str(PurePosixPath("xl") / target))


def text_value(cell, strings):
    if cell.attrib.get("t") == "inlineStr":
        return rich_text(cell)
    value = cell.find(qname(MAIN, "v"))
    if value is None or value.text is None:
        return ""
    if cell.attrib.get("t") == "s":
        return strings[int(value.text)]
    return value.text


def read_rows(path):
    with ZipFile(path) as archive:
        strings = []
        if "xl/sharedStrings.xml" in archive.namelist():
            shared = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            strings = [rich_text(item) for item in shared.findall(qname(MAIN, "si"))]
        sheet = ET.fromstring(archive.read(resolve_sheet(archive)))
        rows = {}
        for row in sheet.iter(qname(MAIN, "row")):
            row_number = int(row.attrib["r"])
            if not FIRST_ROW - 1 <= row_number <= LAST_ROW:
                continue
            cells = {}
            for cell in row.findall(qname(MAIN, "c")):
                column = re.match(r"[A-Z]+", cell.attrib["r"]).group()
                cells[column] = text_value(cell, strings)
            rows[row_number] = cells

    header = rows.get(FIRST_ROW - 1, {})
    if [header.get(col) for col in "ABCD"] != ["Food", "Department", "Category", "Unit"]:
        raise ValueError("Expected Inventory A4:D4 headers Food, Department, Category, Unit")
    result = []
    for row_number in range(FIRST_ROW, LAST_ROW + 1):
        cells = rows.get(row_number, {})
        name, department, category, unit = [cells.get(col, "") for col in "ABCD"]
        if not all(s.strip() for s in (name, department, category, unit)):
            raise ValueError(f"Inventory row {row_number} has a missing required source field")
        if any(value for col, value in cells.items() if col not in {"A", "B", "C", "D"}):
            raise ValueError(f"Inventory row {row_number} contains values outside the intended source fields; review the import")
        result.append((name, department, category, unit, row_number))
    if set(RULES) != {row[1] for row in result}:
        raise ValueError("Workbook departments do not match the explicit Pig City game configuration")
    return result


def stable_sku(name, department, category, unit, occurrence=None):
    # A name alone is insufficient: frozen/canned/fresh versions can share display names.
    identity = [department, category, name, unit]
    if occurrence is not None:
        identity.append(occurrence)
    suffix = hashlib.sha256(compact(identity).encode("utf-8")).hexdigest()[:16]
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    slug = re.sub(r"[^a-z0-9]+", "_", ascii_name).strip("_")[:14].rstrip("_") or "item"
    return f"grocery_{slug}_{suffix}"


def render(rows):
    occurrences = Counter()
    catalog_rows = []
    departments = {}
    seen = set()
    for name, department, category, unit, row_number in rows:
        composite = (name, department, category, unit)
        occurrences[composite] += 1
        # The first occurrence always keeps its identity. Only indistinguishable
        # subsequent rows need an ordinal to avoid collision.
        duplicate = occurrences[composite] if occurrences[composite] > 1 else None
        sku = stable_sku(*composite, duplicate)
        if sku in seen or len(sku) > 40:
            raise ValueError(f"SKU generation collision or invalid length at row {row_number}")
        seen.add(sku)
        catalog_rows.append([sku, name, department, category, unit, row_number])
        categories = departments.setdefault(department, [])
        if category not in categories:
            categories.append(category)

    metadata = {
        "workbook": "Grocery_Inventory.xlsx", "sheet": SHEET, "range": f"A{FIRST_ROW}:D{LAST_ROW}",
        "rowCount": len(rows), "departmentCount": len(departments),
        "categoryCount": sum(len(cats) for cats in departments.values()),
        "dataSha256": hashlib.sha256(compact(rows).encode("utf-8")).hexdigest(),
    }
    info = {}
    for department, categories in departments.items():
        ic, price, stock, reorder_at, meals, joy = RULES[department]
        info[department] = {
            "ic": ic, "price": price, "stock": stock, "reorderAt": reorder_at, "meals": meals, "joy": joy,
            "water": 16 if department == "Beverages" else 0,
            "categories": categories,
        }

    lines = [
        "/* Generated by scripts/import-grocery-catalog.py from the Inventory worksheet's A5:D1514.",
        " * Names, departments, categories and units are source values. Everything in rules is fictional game configuration. */",
        "(function (root) {", "  'use strict';",
        f"  const source = Object.freeze({compact(metadata)});",
        "  const rules = {",
        *[f"    {compact(department)}: {compact(values)}," for department, values in info.items()],
        "  };",
        "  const rows = [",
        *[f"    {compact(row)}," for row in catalog_rows],
        "  ];",
        "  const departments = Object.freeze(Object.keys(rules));",
        "  const departmentInfo = Object.freeze(Object.fromEntries(Object.entries(rules).map(([department, rule]) => [department, Object.freeze({",
        "    ...rule, categories: Object.freeze(rule.categories), unitCost: Math.max(1, Math.ceil(rule.price * .6)),",
        "  })])));",
        "  const fullShops = Object.freeze(['store', 'misomarket']);",
        "  const produceShops = Object.freeze([...fullShops, 'market', 'clover-produce-stand']);",
        "  const catalog = Object.freeze(Object.fromEntries(rows.map(([sku, name, department, category, unit, sourceRow]) => {",
        "    const { ic, price, stock, reorderAt, meals, joy, water, unitCost } = departmentInfo[department];",
        "    return [sku, Object.freeze({ name, department, category, unit, sourceRow, ic, price, unitCost, stock, reorderAt, meals, joy, water,",
        "      shops: department === 'Produce' ? produceShops : fullShops })];",
        "  })));",
        "  const api = Object.freeze({ version: 1, source, departments, departmentInfo, catalog });",
        "  if (typeof module !== 'undefined' && module.exports) module.exports = api;",
        "  else root.PigGroceryCatalog = api;",
        "})(typeof globalThis !== 'undefined' ? globalThis : this);",
    ]
    return "\n".join(lines) + "\n", metadata


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path, help="Path to the original Grocery_Inventory.xlsx workbook")
    parser.add_argument("--output", type=Path, default=OUT, help="Destination module (defaults to checked-in grocery-catalog.js)")
    parser.add_argument("--check", action="store_true", help="Compare exact generated bytes without writing")
    args = parser.parse_args()
    rows = read_rows(args.workbook)
    module, metadata = render(rows)
    contents = module.encode("utf-8")
    if args.check:
        if args.output.read_bytes() != contents:
            raise SystemExit(f"Generated catalog differs from {args.output}")
    else:
        args.output.write_bytes(contents)
    print(f"{'Verified' if args.check else 'Generated'} {metadata['rowCount']} items, {metadata['departmentCount']} departments, {metadata['categoryCount']} department/category pairs")


if __name__ == "__main__":
    main()
