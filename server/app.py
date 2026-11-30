# server/app.py — API и SQLite для «СМЕНЫ». Только стандартная библиотека Python 3.9+.
# Запуск из корня проекта: python3 server/app.py   (или проще: python3 start.py)

import json, os, re, sqlite3, threading, time, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.environ.get("SMENA_DB", os.path.join(ROOT, "smena.db"))
HOST = os.environ.get("HOST", "0.0.0.0")
PORT = int(os.environ.get("PORT", "8000"))
LK = threading.Lock()

DEF = {
    "users": [{"id": "u1", "name": "Артём", "color": "#FF6B3D"}, {"id": "u2", "name": "Даша", "color": "#9B7BFF"}],
    "rates": {"client": 280, "tt": 240, "km": 3.5},
    "prefs": {"theme": "night", "density": "cozy", "sound": True, "motion": True, "roundKm": False, "showPerHour": True},
    "views": [],
}
SHIFT_COLS = ("id", "userId", "date", "type", "clients", "tt", "start", "end",
              "kmPlan", "kmFact", "odoStart", "odoEnd", "status", "updated")
PAY_COLS = ("id", "userId", "from", "to", "amount", "updated")
MIME = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
        ".js": "application/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json"}


def cx():
    c = sqlite3.connect(DB, timeout=20)
    c.row_factory = sqlite3.Row
    return c


def init():
    with cx() as c:
        c.execute("CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)")
        c.execute('CREATE TABLE IF NOT EXISTS shifts(id TEXT PRIMARY KEY,userId TEXT,date TEXT,type TEXT,'
                  'clients INTEGER,tt INTEGER,start TEXT,end TEXT,kmPlan REAL,kmFact REAL,'
                  'odoStart REAL,odoEnd REAL,status TEXT,updated REAL)')
        c.execute('CREATE TABLE IF NOT EXISTS payouts(id TEXT PRIMARY KEY,userId TEXT,"from" TEXT,"to" TEXT,amount REAL,updated REAL)')
        c.execute("CREATE INDEX IF NOT EXISTS ix_date ON shifts(date)")
        for k, v in DEF.items():
            c.execute("INSERT OR IGNORE INTO meta(k,v) VALUES(?,?)", (k, json.dumps(v, ensure_ascii=False)))
        c.execute("INSERT OR IGNORE INTO meta(k,v) VALUES('rev','0')")


def _num(v, lo=0.0, hi=9e7):
    if v is None or v == "":
        return None
    try:
        return max(lo, min(hi, float(v)))
    except (TypeError, ValueError):
        return None


def clean_shift(s):
    if not isinstance(s, dict):
        return None
    t = s.get("type")
    t = t if t in ("clients", "tt", "mixed") else "clients"
    d = str(s.get("date") or "")
    d = d if re.fullmatch(r"\d{4}-\d{2}-\d{2}", d) else time.strftime("%Y-%m-%d")
    tm = lambda v: v if isinstance(v, str) and re.fullmatch(r"\d{2}:\d{2}", v) else ""
    n = lambda v: max(0, min(999, int(v or 0)))
    return (str(s.get("id") or uuid.uuid4().hex[:10]), str(s.get("userId") or "u1"), d, t,
            0 if t == "tt" else n(s.get("clients")), 0 if t == "clients" else n(s.get("tt")),
            tm(s.get("start")), tm(s.get("end")),
            _num(s.get("kmPlan")), _num(s.get("kmFact")), _num(s.get("odoStart")), _num(s.get("odoEnd")),
            "open" if s.get("status") == "open" else "done", float(s.get("updated") or time.time() * 1000))


def clean_payout(p):
    if not isinstance(p, dict):
        return None
    ok = lambda v: isinstance(v, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", v)
    if not ok(p.get("from")) or not ok(p.get("to")):
        return None
    return (str(p.get("id") or uuid.uuid4().hex[:10]), str(p.get("userId") or "all"),
            p["from"], p["to"], max(0.0, float(p.get("amount") or 0)), float(p.get("updated") or time.time() * 1000))


def read(c):
    meta = {k: json.loads(v) for k, v in c.execute("SELECT k,v FROM meta")}
    out = {k: meta.get(k, DEF[k]) for k in DEF}
    out["rev"] = int(meta.get("rev", 0))
    out["shifts"] = [dict(r) for r in c.execute("SELECT * FROM shifts ORDER BY date")]
    out["payouts"] = [dict(r) for r in c.execute('SELECT id,userId,"from","to",amount,updated FROM payouts ORDER BY "from"')]
    return out


def upsert(c, table, cols, row, quoted=()):
    names = ",".join('"%s"' % k if k in quoted else k for k in cols)
    sets = ",".join('%s=excluded.%s' % ('"%s"' % k if k in quoted else k, k) for k in cols[1:])
    c.execute("INSERT INTO %s(%s) VALUES(%s) ON CONFLICT(id) DO UPDATE SET %s"
              % (table, names, ",".join("?" * len(cols)), sets), row)


def mutate(ops):
    with LK, cx() as c:
        for op in ops[:800]:
            t = op.get("t")
            if t == "shift.upsert":
                row = clean_shift(op.get("shift"))
                if row:
                    upsert(c, "shifts", SHIFT_COLS, row)
            elif t == "shift.delete":
                c.executemany("DELETE FROM shifts WHERE id=?", [(str(i),) for i in (op.get("ids") or [])][:800])
            elif t == "payout.upsert":
                row = clean_payout(op.get("payout"))
                if row:
                    upsert(c, "payouts", PAY_COLS, row, quoted=("from", "to"))
            elif t == "payout.delete":
                c.executemany("DELETE FROM payouts WHERE id=?", [(str(i),) for i in (op.get("ids") or [])][:800])
            elif t == "doc" and op.get("key") in DEF:
                c.execute("INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v",
                          (op["key"], json.dumps(op.get("value"), ensure_ascii=False)))
            elif t == "replace":
                st = op.get("state") or {}
                c.execute("DELETE FROM shifts")
                c.execute("DELETE FROM payouts")
                for s in (st.get("shifts") or [])[:20000]:
                    row = clean_shift(s)
                    if row:
                        upsert(c, "shifts", SHIFT_COLS, row)
                for p in (st.get("payouts") or [])[:2000]:
                    row = clean_payout(p)
                    if row:
                        upsert(c, "payouts", PAY_COLS, row, quoted=("from", "to"))
                for k in DEF:
                    if k in st:
                        c.execute("INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v",
                                  (k, json.dumps(st[k], ensure_ascii=False)))
        rev = int(dict(c.execute("SELECT k,v FROM meta").fetchall()).get("rev", 0)) + 1
        c.execute("INSERT INTO meta(k,v) VALUES('rev',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (str(rev),))
        return read(c)


class H(BaseHTTPRequestHandler):
    server_version = "Smena/3.0"
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def send(self, code, body, ctype="application/json; charset=utf-8"):
        b = body.encode("utf-8") if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(b)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        p = urlparse(self.path).path
        try:
            if p == "/api/state":
                with LK, cx() as c:
                    return self.send(200, json.dumps(read(c), ensure_ascii=False))
            rel = "index.html" if p in ("/", "") else p.lstrip("/")
            path = os.path.normpath(os.path.join(ROOT, rel))
            if not path.startswith(ROOT) or not os.path.isfile(path):
                return self.send(404, '{"error":"not found"}')
            with open(path, "rb") as f:
                return self.send(200, f.read(), MIME.get(os.path.splitext(path)[1], "application/octet-stream"))
        except Exception as e:
            return self.send(500, json.dumps({"error": str(e)}))

    def do_POST(self):
        if urlparse(self.path).path != "/api/mutate":
            return self.send(404, '{"error":"not found"}')
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 16 * 1024 * 1024:
                return self.send(413, '{"error":"too large"}')
            data = json.loads(self.rfile.read(n) or b"{}")
            return self.send(200, json.dumps(mutate(data.get("ops") or []), ensure_ascii=False))
        except Exception as e:
            self.send(400, json.dumps({"error": str(e)}))


if __name__ == "__main__":
    init()
    print("СМЕНА → http://%s:%d   (БД: %s)" % (HOST, PORT, DB))
    try:
        ThreadingHTTPServer((HOST, PORT), H).serve_forever()
    except KeyboardInterrupt:
        print("\nОстановлено.")