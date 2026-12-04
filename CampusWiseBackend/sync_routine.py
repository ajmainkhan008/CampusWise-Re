"""CampusWise: automatically sync the latest published B.Sc. SWE class routine.

Run from CampusWiseBackend (where parse_routine.py is located):
    python sync_routine.py

Run this file periodically using Windows Task Scheduler on the computer/server.
Requires: requests, openpyxl, parse_routine.py, frontend/src/data/routine_all.json.
Does not alter the Django database. A production React build must be rebuilt/redeployed
when src/data/routine_all.json changes.
"""
import hashlib
import json
import os
import tempfile
from collections import Counter
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

import requests

from parse_routine import extract_routine

BACKEND = Path(__file__).resolve().parent
FRONTEND_JSON = BACKEND.parent / 'CampusWiseFrontend' / 'src' / 'data' / 'routine_all.json'
WORK_DIR = BACKEND / 'routine_sync'
STATE_FILE = WORK_DIR / 'state.json'
LOCK_FILE = WORK_DIR / 'sync.lock'
API = 'https://webbackend.daffodilvarsity.edu.bd/api/v1/public/department/swe/notice'
TRUSTED_HOST = 'webbackend.daffodilvarsity.edu.bd'
TIMEOUT = 25
MAX_FILE_BYTES = 15 * 1024 * 1024


@contextmanager
def routine_sync_lock():
    """Prevent the terminal and Admin Panel from syncing at the same time."""
    WORK_DIR.mkdir(parents=True, exist_ok=True)

    with LOCK_FILE.open('a+b') as lock_file:
        # Windows uses msvcrt; Linux/macOS use fcntl.
        if os.name == 'nt':
            import msvcrt

            lock_file.seek(0, os.SEEK_END)
            if lock_file.tell() == 0:
                lock_file.write(b'0')
                lock_file.flush()
            lock_file.seek(0)
            try:
                msvcrt.locking(lock_file.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError as exc:
                raise RuntimeError(
                    'Routine synchronization is already running. Please wait.'
                ) from exc
        else:
            import fcntl

            try:
                fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            except OSError as exc:
                raise RuntimeError(
                    'Routine synchronization is already running. Please wait.'
                ) from exc

        try:
            yield
        finally:
            if os.name == 'nt':
                lock_file.seek(0)
                msvcrt.locking(lock_file.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)


def api_json(session, page):
    r = session.get(API, params={'page': page}, timeout=TIMEOUT)
    r.raise_for_status()
    payload = r.json()
    if payload.get('status') is not True or not isinstance(payload.get('data'), list):
        raise ValueError('Unexpected DIU notice API response')
    return payload


def recent_routine(session):
    """Find newest B.Sc. SWE Class Schedule with an .xlsx attachment."""
    first = api_json(session, 1)
    total_pages = int(first.get('pagination', {}).get('last_page') or 1)
    # Check up to 3 pages. The latest notices normally appear first.
    batches = [first] + [api_json(session, p) for p in range(2, min(total_pages, 3) + 1)]
    candidates = []
    for batch in batches:
        for notice in batch['data']:
            title = str(notice.get('title') or '')
            if notice.get('publication_status') != 1:
                continue
            if str(notice.get('notice_category') or '').lower() != 'class schedule':
                continue
            if str(notice.get('department') or '').lower() != 'software engineering':
                continue
            if 'routine' not in title.lower():
                continue
            # Avoid postgraduate courses and cyber security notices.
            lowered = title.lower()
            if any(x in lowered for x in ('m.sc', 'msc', 'cyber security', 'm.s.')):
                continue
            for file in notice.get('noticeFiles') or []:
                url = str(file.get('file_name') or '')
                parsed = urlparse(url)
                if parsed.scheme != 'https' or parsed.hostname != TRUSTED_HOST:
                    continue
                if not parsed.path.lower().endswith('.xlsx'):
                    continue
                candidates.append((int(notice['id']), int(file.get('id') or 0), title, url))
    if not candidates:
        raise RuntimeError('No published B.Sc. SWE Excel class routine in recent notices')
    return max(candidates, key=lambda c: (c[0], c[1]))


def download_excel(session, url, target):
    with session.get(url, timeout=60, stream=True) as r:
        r.raise_for_status()
        length = r.headers.get('Content-Length')
        if length and int(length) > MAX_FILE_BYTES:
            raise ValueError('Attachment exceeds allowed file size')
        size = 0
        with target.open('wb') as output:
            for chunk in r.iter_content(chunk_size=65536):
                size += len(chunk)
                if size > MAX_FILE_BYTES:
                    raise ValueError('Attachment exceeds allowed file size')
                output.write(chunk)
    if target.stat().st_size < 100:
        raise ValueError('Downloaded file is unexpectedly small')


def atomic_write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix='.routine-', suffix='.json', dir=path.parent)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            json.dump(data, stream, indent=2, ensure_ascii=False)
        os.replace(temp_name, path)
    finally:
        if os.path.exists(temp_name):
            os.unlink(temp_name)


def _sync_without_lock():
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    if not (BACKEND / 'parse_routine.py').exists():
        raise FileNotFoundError('Place parse_routine.py next to sync_routine.py')
    if not FRONTEND_JSON.parent.exists():
        raise FileNotFoundError(f'Frontend data folder missing: {FRONTEND_JSON.parent}')

    with requests.Session() as session:
        session.headers['User-Agent'] = 'CampusWiseRoutineSync/1.0 (student project)'
        notice_id, file_id, title, url = recent_routine(session)
        notice_key = f'{notice_id}:{file_id}'
        print(f'Latest Excel notice: {notice_id} | {title}')
        state = {}
        if STATE_FILE.exists():
            state = json.loads(STATE_FILE.read_text(encoding='utf-8'))
        if state.get('notice_key') == notice_key and FRONTEND_JSON.exists():
            print('No new Excel routine. Nothing changed.')
            return

        with tempfile.TemporaryDirectory(dir=WORK_DIR) as scratch:
            workbook_path = Path(scratch) / 'candidate.xlsx'
            download_excel(session, url, workbook_path)
            data, invalid = extract_routine(workbook_path)
            valid = [entry for entry in data if entry.get('section') and entry.get('course_code')]
            days = {entry['day'] for entry in valid}
            ratio = len(valid) / max(len(data), 1)
            print(f'Parsed: {len(data)} entries, {len(days)} days, {len(invalid)} unrecognized labels')
            # Guard against website redesign or incompatible uploaded workbook.
            if len(data) < 100 or len(days) < 4 or ratio < 0.95:
                raise ValueError('Routine quality check failed; old routine was kept')
            if not all(entry.get('start_time') and entry.get('end_time') and entry.get('room') for entry in data):
                raise ValueError('Incomplete timetable; old routine was kept')
            # Keep a recoverable version of the old published JSON.
            if FRONTEND_JSON.exists():
                backup = WORK_DIR / 'routine_previous.json'
                backup.write_bytes(FRONTEND_JSON.read_bytes())
            atomic_write_json(FRONTEND_JSON, data)
            atomic_write_json(BACKEND / 'parsed_routines' / 'routine_all.json', data)
            atomic_write_json(STATE_FILE, {
                'notice_key': notice_key,
                'notice_id': notice_id,
                'file_id': file_id,
                'notice_title': title,
                'source_url': url,
                'entry_count': len(data),
                'unrecognized_labels': len(invalid),
                'updated_at_utc': datetime.now(timezone.utc).isoformat(),
            })
            print(f'UPDATED: {FRONTEND_JSON}')
            print('Backup: routine_sync/routine_previous.json (if previous file existed)')
            print('In development Vite usually reloads. Production needs a frontend rebuild/redeploy.')
            if invalid:
                print('Review course labels:', [(x['excel_row'], x['course_label']) for x in invalid[:5]])


def sync():
    """Run the existing sync process while holding the shared terminal/admin lock."""
    with routine_sync_lock():
        return _sync_without_lock()


if __name__ == '__main__':
    try:
        sync()
    except Exception as exc:
        print(f'SYNC FAILED: {exc}')
        raise SystemExit(1)
