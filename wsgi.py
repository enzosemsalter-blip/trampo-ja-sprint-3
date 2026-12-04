"""Ponto de entrada WSGI para o Trampo Já na Vercel."""
from email.message import Message
from http import HTTPStatus
import logging

from contextlib import closing
from app import CLOUD, TrampoJaRequests, connect, init_database


class WsgiRequest(TrampoJaRequests):
    def __init__(self, environ, start_response):
        self.path = environ["PATH_INFO"]
        self.rfile = environ["wsgi.input"]
        self.headers = Message()
        for header, key in (
            ("Content-Type", "CONTENT_TYPE"),
            ("Content-Length", "CONTENT_LENGTH"),
            ("Cookie", "HTTP_COOKIE"),
        ):
            if environ.get(key):
                self.headers[header] = environ[key]
        self.start_response = start_response
        self.content = b""

    def respond(self, status, headers, content):
        self.start_response(f"{status} {HTTPStatus(status).phrase}", headers)
        self.content = content

    def log_error(self, message, *args):
        logging.getLogger(__name__).error(message, *args)


if not CLOUD:
    with closing(connect()) as db, db:
        init_database(db)


def app(environ, start_response):
    request = WsgiRequest(environ, start_response)
    method = environ["REQUEST_METHOD"]
    if method in ("GET", "HEAD"):
        request.do_GET()
    elif method == "POST":
        request.do_POST()
    else:
        request.send_json(405, {"erro": "Método não permitido."})
    return [b"" if method == "HEAD" else request.content]
