#!/bin/bash
# LUMIE 통합 대시보드 → 애플 iCloud Drive 자동 백업 스크립트
# - Supabase 실시간 클라우드의 최신 스냅샷을 가져와 내 iCloud Drive/LUMIE_아이클라우드_백업 폴더에 자동 저장
# - 한국·홍콩·대만 어디서 작업해도 맥이 켜져 있으면 30분마다 자동 백업 + 수동 즉시 실행(--force) 지원

set -euo pipefail

FORCE="${1:-}"
ICLOUD_DIR="$HOME/Library/Mobile Documents/com~apple~CloudDocs/LUMIE_아이클라우드_백업"
SUPABASE_URL="https://vtwtehetmxebcdaprtwa.supabase.co"
SUPABASE_KEY="sb_publishable_dABPhPZQ6ebKNLcBAMqb4w_ayKHgChn"
ROOM_ID="lumie-main-workspace"
STATE_FILE="$ICLOUD_DIR/.last_revision"

mkdir -p "$ICLOUD_DIR"

TMP_JSON="$(mktemp)"
trap 'rm -f "$TMP_JSON"' EXIT

HTTP_CODE=$(curl -sS -o "$TMP_JSON" -w "%{http_code}" \
  "${SUPABASE_URL}/rest/v1/lumie_sync_state?select=room_id,payload,revision,updated_by,updated_at&room_id=eq.${ROOM_ID}" \
  -H "apikey: ${SUPABASE_KEY}")

if [ "$HTTP_CODE" != "200" ]; then
  echo "[LUMIE iCloud Backup] 클라우드 조회 실패 (HTTP $HTTP_CODE)" >&2
  exit 1
fi

RESULT=$(/usr/bin/python3 - "$TMP_JSON" "$ICLOUD_DIR" "$STATE_FILE" "$FORCE" "$SUPABASE_URL" "$SUPABASE_KEY" "$ROOM_ID" <<'PY'
import json, os, re, sys, urllib.request, urllib.parse
from datetime import datetime

tmp_json, icloud_dir, state_file, force_flag, sb_url, sb_key, room_id = sys.argv[1:8]

with open(tmp_json, "r", encoding="utf-8") as f:
    rows = json.load(f)

if not isinstance(rows, list) or len(rows) == 0 or not rows[0].get("payload"):
    print("EMPTY")
    sys.exit(0)

row = rows[0]
rev = str(row.get("revision", 0))
updated_by = row.get("updated_by") or "팀원"
payload = row["payload"]

last_rev = ""
if os.path.exists(state_file):
    try:
        with open(state_file, "r", encoding="utf-8") as sf:
            last_rev = sf.read().strip()
    except Exception:
        last_rev = ""

if force_flag != "--force" and last_rev == rev and os.path.exists(os.path.join(icloud_dir, "LUMIE_최신백업.json")):
    print(f"UNCHANGED:{rev}")
    sys.exit(0)

now = datetime.now()
base_name = now.strftime("%Y-%m-%d_%H시%M분")
filename = f"{base_name}.json"
out_path = os.path.join(icloud_dir, filename)
if os.path.exists(out_path):
    filename = now.strftime("%Y-%m-%d_%H시%M분%S초.json")
    out_path = os.path.join(icloud_dir, filename)
latest_path = os.path.join(icloud_dir, "LUMIE_최신백업.json")

payload["icloudSyncedAt"] = now.isoformat()
payload["icloudSyncedRev"] = int(rev) if rev.isdigit() else rev
payload["icloudUpdatedBy"] = updated_by

text = json.dumps(payload, ensure_ascii=False, indent=2)
with open(out_path, "w", encoding="utf-8") as out:
    out.write(text)
with open(latest_path, "w", encoding="utf-8") as latest:
    latest.write(text)
with open(state_file, "w", encoding="utf-8") as sf:
    sf.write(rev)

# 오래된 백업은 최신 60개만 유지 (날짜형 및 구형 파일명 모두 포함)
date_pat = re.compile(r"^\d{4}-\d{2}-\d{2}_.*\.json$")
files = sorted(
    [
        fn for fn in os.listdir(icloud_dir)
        if fn.endswith(".json") and fn != "LUMIE_최신백업.json"
        and (date_pat.match(fn) or fn.startswith("LUMIE_아이클라우드백업_"))
    ],
    key=lambda fn: os.path.getmtime(os.path.join(icloud_dir, fn)),
    reverse=True
)
for old in files[60:]:
    try:
        os.remove(os.path.join(icloud_dir, old))
    except Exception:
        pass

# 대시보드 [☁️ 팀 공유 클라우드 백업 공간]에도 동일한 날짜·시각 이름으로 자동 통일 등록
try:
    cloud_label = filename.replace(".json", "").replace("_", " ") + " (아이클라우드 백업)"
    headers = {"apikey": sb_key, "Content-Type": "application/json"}
    check_url = (
        f"{sb_url}/rest/v1/lumie_backups?select=id&room_id=eq.{urllib.parse.quote(room_id)}"
        f"&label=eq.{urllib.parse.quote(cloud_label)}&limit=1"
    )
    req_chk = urllib.request.Request(check_url, headers=headers)
    with urllib.request.urlopen(req_chk, timeout=10) as resp_chk:
        existing = json.loads(resp_chk.read().decode("utf-8") or "[]")
    if not existing:
        body = json.dumps({
            "room_id": room_id,
            "label": cloud_label,
            "created_by": updated_by,
            "payload": payload,
        }, ensure_ascii=False).encode("utf-8")
        req_post = urllib.request.Request(
            f"{sb_url}/rest/v1/lumie_backups",
            data=body,
            headers={**headers, "Prefer": "return=minimal"},
            method="POST",
        )
        with urllib.request.urlopen(req_post, timeout=15):
            pass
except Exception:
    pass

print(f"SAVED:{filename}:{updated_by}:{rev}")
PY
)

echo "$RESULT"
