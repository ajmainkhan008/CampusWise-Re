
from pathlib import Path
from itertools import islice
from openpyxl import load_workbook

folder = Path("downloaded_routines")
files = list(folder.glob("*.xlsx"))

if not files:
    print("No Excel file found.")
    raise SystemExit

file_path = files[0]

workbook = load_workbook(
    file_path,
    read_only=True,
    data_only=True
)

print("Reading:", file_path.name)

for sheet in workbook:
    print("\nSHEET:", sheet.title)
    print("=" * 60)

    if sheet.max_row is None:
        sheet.reset_dimensions()

    for row_number, row in enumerate(
        islice(sheet.iter_rows(values_only=True), 8),
        start=1
    ):
        print(f"\n--- ROW {row_number} ---")

        for col_number, value in enumerate(row, start=1):
            if value is not None:
                print(
                    f"Column {col_number}: {value}"
                )

workbook.close()
