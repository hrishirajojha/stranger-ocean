#!/bin/bash
# Seeds a TEST identity with: one own letter, one saved letter, one conversation (reply to a demo letter). Prints token.
U=$(grep REACT_APP_BACKEND_URL /app/frontend/.env | cut -d= -f2)/api
H=(-H "X-Test-Run: 1" -H "Content-Type: application/json")
TOK=$(curl -s -X POST "${H[@]}" $U/identity | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d.get("token"))')
A=(-H "X-Stranger-Token: $TOK")
curl -s -X POST "${H[@]}" "${A[@]}" $U/letters -d '{"title":"TEST_ postcard check","content":"Dear stranger, this is a TEST letter written to check that the postcard looks the same everywhere. The sea was calm today and I thought of you.","country":"PT"}' | head -c 200; echo
IDS=$(curl -s "${H[@]}" "${A[@]}" "$U/letters?limit=5" | python3 -c 'import sys,json;d=json.load(sys.stdin);d=d.get("letters",d) if isinstance(d,dict) else d;print(" ".join(x["id"] for x in d if not x.get("heavy"))[:200])')
set -- $IDS
curl -s -X POST "${H[@]}" "${A[@]}" $U/letters/$1/save | head -c 100; echo
curl -s -X POST "${H[@]}" "${A[@]}" $U/letters/$2/reply -d '{"content":"Thank you for this letter, it made my day a little lighter."}' | head -c 200; echo
echo "TOKEN=$TOK SAVED=$1 REPLIED=$2"
