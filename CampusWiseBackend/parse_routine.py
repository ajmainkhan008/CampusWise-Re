"""Convert DIU SWE room-based Excel timetable into JSON.

Run from CampusWiseBackend:
    python parse_routine.py
    python parse_routine.py --section 44-E
    python parse_routine.py --section 44-E --lab E1

Input: downloaded_routines/*.xlsx (latest modified file)
Output: parsed_routines/routine_all.json and optionally routine_<section>.json
No Django or database changes.
"""
import argparse
import json
import re
from collections import Counter
from datetime import datetime
from pathlib import Path

from openpyxl import load_workbook

DAYS = {"saturday", "sunday", "monday", "tuesday", "wednesday", "thursday", "friday"}
TIME_SLOTS = [
    ("08:30", "10:00"),
    ("10:00", "11:30"),
    ("11:30", "13:00"),
    ("13:00", "14:30"),
    ("14:30", "16:00"),
    ("16:00", "17:30"),
]
# E.g. SE233-44-A2 -> course=SE233, batch=44, section=A, lab=A2
# Also recognizes specialization groups: SE331-41-DSF1.
COURSE_RE = re.compile(r"^(?P<course>[A-Za-z]{2,}\d+[A-Za-z]*)-(?P<batch>[A-Za-z0-9]+)-(?P<group>[A-Za-z]+)(?P<labnum>[12])?$", re.I)


def normalized_room(value):
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def parse_course(value):
    label = str(value).strip()
    m = COURSE_RE.fullmatch(label)
    if not m:
        return {"course_code": None, "batch": None, "section": None, "lab_group": None}
    g = m.group("group").upper()
    digit = m.group("labnum")
    return {
        "course_code": m.group("course").upper(),
        "batch": m.group("batch").upper(),
        "section": f'{m.group("batch").upper()}-{g}',
        "lab_group": f"{g}{digit}" if digit else None,
    }


def extract_routine(path):
    workbook = load_workbook(path, read_only=True, data_only=True)
    classes, unparsed = [], []
    for sheet in workbook:
        # Some Excel files omit dimensions in read-only mode.
        if sheet.max_row is None or sheet.max_column is None:
            sheet.reset_dimensions()
        day = None
        for row_index, row in enumerate(sheet.iter_rows(values_only=True), start=1):
            room = row[0] if row else None
            if room is None:
                continue
            room_text = normalized_room(room)
            possible_day = room_text.strip().lower()
            if possible_day in DAYS and all(x is None for x in row[1:]):
                day = possible_day.capitalize()
                continue
            # Ignore title/header before the first day.
            if day is None or possible_day in {"class", ""}:
                continue
            # Every time slot consists of 2 columns: course, teacher.
            for slot_index, (start, end) in enumerate(TIME_SLOTS):
                course_col = 1 + slot_index * 2
                faculty_col = course_col + 1
                course = row[course_col] if course_col < len(row) else None
                teacher = row[faculty_col] if faculty_col < len(row) else None
                if course is None or not str(course).strip():
                    continue
                raw_course = str(course).strip()
                parsed = parse_course(raw_course)
                item = {
                    "day": day,
                    "start_time": start,
                    "end_time": end,
                    "room": room_text,
                    "course_label": raw_course,
                    **parsed,
                    "faculty": str(teacher).strip() if teacher is not None else None,
                    "sheet": sheet.title,
                    "excel_row": row_index,
                }
                classes.append(item)
                if parsed["course_code"] is None:
                    unparsed.append(item)
    workbook.close()
    return classes, unparsed


def matches_section(item, section, lab):
    # A main-section view includes its theory classes and associated labs.
    if item["section"] != section:
        return False
    # With a specified lab, show common classes (no lab suffix) plus that lab.
    return not lab or item["lab_group"] is None or item["lab_group"] == lab


def main():
    parser = argparse.ArgumentParser(description="Parse the DIU SWE weekly routine")
    parser.add_argument("--input", type=Path, help="Optional Excel file path")
    parser.add_argument("--section", help="Example: 44-E")
    parser.add_argument("--lab", help="Example: E1")
    args = parser.parse_args()

    if args.lab and not args.section:
        parser.error("--lab requires --section")
    folder = Path(__file__).resolve().parent
    choices = sorted((folder / "downloaded_routines").glob("*.xlsx"), key=lambda p: p.stat().st_mtime, reverse=True)
    path = args.input or (choices[0] if choices else None)
    if path is None or not path.exists():
        parser.error("No Excel found; put an .xlsx file in downloaded_routines/")

    classes, unparsed = extract_routine(path)
    output_dir = folder / "parsed_routines"
    output_dir.mkdir(exist_ok=True)
    output_file = output_dir / "routine_all.json"
    with output_file.open("w", encoding="utf-8") as f:
        json.dump(classes, f, indent=2, ensure_ascii=False)

    print("Excel:", path.name)
    print("Total timetable cells:", len(classes))
    print("Days:", dict(Counter(c["day"] for c in classes)))
    print("Unrecognized course labels:", len(unparsed))
    if unparsed:
        print("Examples requiring review:", [(x["excel_row"], x["course_label"]) for x in unparsed[:8]])
    print("All data saved:", output_file)

    if args.section:
        section = args.section.upper().strip()
        lab = args.lab.upper().strip() if args.lab else None
        selected = [x for x in classes if matches_section(x, section, lab)]
        name = re.sub(r"[^A-Za-z0-9_-]", "_", section + ("_" + lab if lab else ""))
        target = output_dir / f"routine_{name}.json"
        with target.open("w", encoding="utf-8") as f:
            json.dump(selected, f, indent=2, ensure_ascii=False)
        print(f"Selected {section} lab={lab or 'all'}: {len(selected)} time-slot entries")
        print("Filtered data saved:", target)
        for entry in selected[:8]:
            print(f'  {entry["day"]:9} {entry["start_time"]}-{entry["end_time"]} '
                  f'{entry["course_label"]:18} {entry["room"]:18} {entry["faculty"]}')


if __name__ == "__main__":
    main()
