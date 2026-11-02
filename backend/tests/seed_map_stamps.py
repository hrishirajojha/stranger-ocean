# Seed a test identity with a few stamps for Map page UI tests. Prints token + countries as JSON.
import json, os, uuid, requests

BASE = open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].split()[0].rstrip("/") + "/api"
H = {"X-Test-Run": "1"}
r = requests.post(f"{BASE}/identity", headers={**H, "X-Device-Id": "maptest-" + uuid.uuid4().hex[:10]})
r.raise_for_status()
tok = r.json()["token"]
H["X-Stranger-Token"] = tok
seen = {}
for _ in range(40):
    lr = requests.get(f"{BASE}/letters/random", headers=H)
    if lr.status_code != 200:
        continue
    l = lr.json().get("letter", lr.json())
    c = l.get("country")
    if not c or c == "SEA":
        continue
    if seen.get(c, 0) >= 3 or l["id"] in seen.get("_ids", []):
        continue
    cr = requests.post(f"{BASE}/stamps/collect", json={"letter_id": l["id"]}, headers=H)
    if cr.status_code == 200 and cr.json().get("collected"):
        seen[c] = seen.get(c, 0) + 1
        seen.setdefault("_ids", []).append(l["id"])
    if len([k for k in seen if k != "_ids"]) >= 5 and max(v for k, v in seen.items() if k != "_ids") >= 2:
        break
st = requests.get(f"{BASE}/stamps", headers=H).json()
print(json.dumps({"token": tok, "stamps": [(b["country"], b["count"]) for b in st]}))
