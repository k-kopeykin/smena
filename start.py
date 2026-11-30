# start.py — запуск проекта в браузере одной командой.
#   python3 start.py            → http://127.0.0.1:8000, браузер откроется сам
#   python3 start.py --lan      → доступ с телефона по Wi-Fi
#   python3 start.py --port 9000
# Зависимостей нет. Данные — в smena.db рядом с проектом.

import argparse, importlib.util, os, socket, sys, threading, webbrowser
from http.server import ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))


def say(t=""):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    print(t, flush=True)


def free(host, port):
    with socket.socket() as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            s.bind((host, port))
            return True
        except OSError:
            return False


def pick(host, wanted):
    if wanted:
        return wanted if free(host, wanted) else None
    for p in (8000, 8080, 8001, 8081, 5000, 3000, 7000):
        if free(host, p):
            return p
    with socket.socket() as s:
        s.bind((host, 0))
        return s.getsockname()[1]


def lan_ip():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except Exception:
        return None


def main():
    if sys.version_info < (3, 9):
        say("Нужен Python 3.9+. Сейчас: %s" % sys.version.split()[0])
        return 1
    ap = argparse.ArgumentParser(description="Запуск «СМЕНЫ»")
    ap.add_argument("--lan", action="store_true")
    ap.add_argument("--port", type=int, default=0)
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--db", default="")
    a = ap.parse_args()

    need = ["index.html", "server/app.py", "assets/js/app.js"]
    miss = [f for f in need if not os.path.isfile(os.path.join(ROOT, f))]
    if miss:
        say("Не найдено: %s" % ", ".join(miss))
        say("Запускайте start.py из корня проекта.")
        return 1

    host = "0.0.0.0" if a.lan else "127.0.0.1"
    port = pick(host, a.port)
    if not port:
        say("Порт занят. Задайте другой: python3 start.py --port 9010")
        return 1
    os.environ["HOST"], os.environ["PORT"] = host, str(port)
    if a.db:
        os.environ["SMENA_DB"] = os.path.abspath(a.db)

    spec = importlib.util.spec_from_file_location("smena_app", os.path.join(ROOT, "server", "app.py"))
    app = importlib.util.module_from_spec(spec)
    sys.modules["smena_app"] = app
    spec.loader.exec_module(app)
    app.init()

    ThreadingHTTPServer.daemon_threads = True
    try:
        srv = ThreadingHTTPServer((host, port), app.H)
    except OSError as e:
        say("Не удалось занять порт %d: %s" % (port, e))
        return 1

    url = "http://127.0.0.1:%d" % port
    say("\n  С М Е Н А  ·  учёт доставок и заработка\n")
    say("  Бразер:            %s" % url)
    if a.lan:
        ip = lan_ip()
        say("  С телефона (Wi-Fi): http://%s:%d" % (ip, port) if ip else "  С телефона: http://<IP-ПК>:%d" % port)
    else:
        say("  Нужен телефон?     python3 start.py --lan")
    say("  База:              %s" % app.DB)
    say("  Остановить:        Ctrl+C\n")

    if not a.no_browser:
        threading.Timer(0.7, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        say("\n  Остановлено. Данные в %s" % app.DB)
    finally:
        srv.shutdown()
        srv.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())