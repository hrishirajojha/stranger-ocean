"""Every pytest run gets its own backend on a throwaway database (<DB_NAME>_test), dropped at the end even if tests fail.
All requests are tagged X-Test-Run: 1 so anything that leaks is marked is_test and hidden from the public ocean."""
import os
import socket
import subprocess
import sys
import time
from pathlib import Path

import requests
from dotenv import dotenv_values

BACKEND = Path(__file__).resolve().parent.parent
_env = dotenv_values(BACKEND / ".env")
TEST_DB = f"{_env['DB_NAME']}_test"

_orig_request = requests.sessions.Session.request


def _tagged(self, method, url, **kw):
    kw["headers"] = {"X-Test-Run": "1", **(kw.get("headers") or {})}
    return _orig_request(self, method, url, **kw)


requests.sessions.Session.request = _tagged
_server = None


def _free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _up(port):
    try:
        return requests.get(f"http://127.0.0.1:{port}/api/categories", timeout=1).ok
    except requests.RequestException:
        return False


def pytest_configure(config):
    global _server
    if hasattr(config, "workerinput"):
        return
    port = _free_port()
    os.environ["REACT_APP_BACKEND_URL"] = f"http://127.0.0.1:{port}"
    os.environ["DB_NAME"] = TEST_DB
    env = {**os.environ, "DB_NAME": TEST_DB}
    _server = subprocess.Popen([sys.executable, "-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", str(port)],
                               cwd=BACKEND, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(60):
        if _up(port):
            return
        time.sleep(0.5)
    raise RuntimeError("test backend did not start")


def pytest_unconfigure(config):
    if hasattr(config, "workerinput"):
        return
    if _server:
        _server.terminate()
        _server.wait(10)
    from pymongo import MongoClient
    MongoClient(_env["MONGO_URL"]).drop_database(TEST_DB)
