
import requests

API_URL = "https://webbackend.daffodilvarsity.edu.bd/api/v1/public/department/swe/notice"

def scrape_routines():
    response = requests.get(
        API_URL,
        params={"page": 1},
        timeout=20
    )
    response.raise_for_status()

    result = response.json()

    if not result.get("status"):
        print("API returned an error.")
        return

    notices = result.get("data", [])
    pagination = result.get("pagination", {})

    print("Total Notices:", pagination.get("total"))
    print("Total Pages:", pagination.get("last_page"))
    print("\n--- Routine Notices ---\n")

    count = 0

    for notice in notices:
        title = notice.get("title", "")
        category = notice.get("notice_category", "")

        if not any(word in title.lower() for word in [
            "routine", "schedule", "exam"
        ]):
            continue

        count += 1

        print("Title:", title)
        print("Category:", category)
        print("Date:", notice.get("create_at"))

        for attachment in notice.get("noticeFiles", []):
            print("File:", attachment.get("file_title"))
            print("Download:", attachment.get("file_name"))

        print("-" * 50)

    print("Matching Notices:", count)


if __name__ == "__main__":
    scrape_routines()
