
import requests
from pathlib import Path
from urllib.parse import urlparse

API_URL = "https://webbackend.daffodilvarsity.edu.bd/api/v1/public/department/swe/notice"

DOWNLOAD_DIR = Path("downloaded_routines")
DOWNLOAD_DIR.mkdir(exist_ok=True)

response = requests.get(
    API_URL,
    params={"page": 1},
    timeout=20
)
response.raise_for_status()

notices = response.json().get("data", [])

downloaded = False

for notice in notices:
    title = notice.get("title", "")

    if "class routine" not in title.lower():
        continue

    for attachment in notice.get("noticeFiles", []):
        file_url = attachment.get("file_name", "")

        if not file_url:
            continue

        file_path = urlparse(file_url).path.lower()

        if not file_path.endswith(".xlsx"):
            continue

        filename = (
            Path(urlparse(file_url).path).name
            or "routine.xlsx"
        )

        save_path = DOWNLOAD_DIR / filename

        print("Downloading:", title)

        file_response = requests.get(
            file_url,
            timeout=60
        )
        file_response.raise_for_status()

        save_path.write_bytes(file_response.content)

        print("Saved:", save_path)
        downloaded = True
        break

    if downloaded:
        break

if not downloaded:
    print("No matching .xlsx file found on page 1.")
