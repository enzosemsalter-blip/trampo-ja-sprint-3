"""Servidor local do protótipo acadêmico Trampo Já."""
import argparse
from contextlib import closing
import hashlib
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import time
import unicodedata
from urllib.parse import urlsplit

BASE = Path(__file__).resolve().parent
DATABASE = Path(os.environ.get("TRAMPOJA_DB", BASE / "trampo-ja.sqlite3"))
TYPES = ("Alimentação e eventos", "Limpeza e serviços gerais", "Logística",
         "Atendimento e vendas", "Outros")
# Pontos de referência aproximados para a demonstração de busca por região.
REGIONS = {
    "Centro": (-23.4679, -46.5265),
    "Vila Galvão": (-23.4550, -46.5630),
    "Picanço": (-23.4455, -46.5395),
    "Macedo": (-23.4702, -46.5109),
    "Bonsucesso": (-23.4112, -46.4049),
}
DEMO_EMAIL = {role: f"{mail}@example.test" for role, mail in
              (("Trabalhador", "freelancer"), ("Contratante", "empresa"), ("Admin", "painel"))}
STATIC = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/styles.css": ("styles.css", "text/css; charset=utf-8"),
    "/app.js": ("app.js", "text/javascript; charset=utf-8"),
}
SESSION_LIFETIME = 8 * 60 * 60
USER_SUMMARY = "id, nome_completo, tipo_perfil"


class ApiError(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


def connect():
    db = sqlite3.connect(DATABASE)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def init_database():
    with closing(connect()) as db, db:
        db.executescript((BASE / "schema.sql").read_text(encoding="utf-8"))
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM usuarios WHERE email = ?", (DEMO_EMAIL["Admin"],)).fetchone():
            return

        for name, role, function in (
            ("Freelancer Demo", "Trabalhador", "Atendimento"),
            ("Empresa Demo", "Contratante", "Contratação"),
            ("Painel Demo", "Admin", "Gestão"),
        ):
            db.execute(
                """INSERT INTO usuarios
                   (nome_completo, telefone, endereco, email, tipo_perfil, funcao_principal)
                   VALUES (?, '00000000000', 'Guarulhos, SP', ?, ?, ?)""",
                (name, DEMO_EMAIL[role], role, function),
            )

        owner_id = db.execute("SELECT id FROM usuarios WHERE email = ?",
                              (DEMO_EMAIL["Contratante"],)).fetchone()["id"]
        for title, category, rate, region in (
            ("Garçom para evento no sábado", TYPES[0], 15000, "Centro"),
            ("Diarista para escritório", TYPES[1], 12000, "Vila Galvão"),
            ("Auxiliar de estoque", TYPES[2], 18000, "Macedo"),
        ):
            db.execute(
                """INSERT INTO vagas
                   (contratante_id, titulo, tipo_vaga, valor_dia, localizacao, latitude, longitude)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (owner_id, title, category, rate, f"{region}, Guarulhos – SP", *REGIONS[region]),
            )


def rows(db, query, parameters=()):
    return [dict(row) for row in db.execute(query, parameters)]


def required_text(data, field, label, maximum):
    value = data.get(field)
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > maximum:
        raise ApiError(400, f"Informe {label} com até {maximum} caracteres.")
    return value.strip()


def choose(data, field, options):
    value = data.get(field)
    if value not in options:
        raise ApiError(400, "Selecione uma das opções disponíveis.")
    return value


def normalize(text):
    return "".join(
        character for character in unicodedata.normalize("NFD", text.casefold())
        if not unicodedata.combining(character)
    )


def coordinates(location):
    parts = re.split(r"[,–]", normalize(location))
    if not any("guarulhos" in part for part in parts):
        return None, None
    return next((point for area, point in REGIONS.items() if normalize(area) == parts[0].strip()),
                (None, None))


def password_hash(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1).hex()


def require(user, *roles):
    if user is None or user["tipo_perfil"] not in roles:
        raise ApiError(403, "Acesse com um perfil autorizado para continuar.")


class Handler(BaseHTTPRequestHandler):
    server_version = "TrampoJa"

    def send_bytes(self, status, content, mime, cookie=None):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'")
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(content)

    def send_json(self, status, payload, cookie=None):
        self.send_bytes(status, json.dumps(payload, ensure_ascii=False).encode(),
                        "application/json; charset=utf-8", cookie)

    def token(self):
        try:
            cookies = SimpleCookie(self.headers.get("Cookie", ""))
            return cookies["trampoja"].value if "trampoja" in cookies else ""
        except CookieError:
            return ""

    def session(self, db, user_id):
        token = secrets.token_urlsafe(32)
        now = int(time.time())
        db.execute("DELETE FROM sessoes WHERE token = ? OR expira_em <= ?", (self.token(), now))
        db.execute("INSERT INTO sessoes VALUES (?, ?, ?)", (token, user_id, now + SESSION_LIFETIME))
        return f"trampoja={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age={SESSION_LIFETIME}"

    def user(self, db):
        return db.execute(
            """SELECT u.id, u.nome_completo, u.tipo_perfil FROM usuarios u
               JOIN sessoes s ON s.usuario_id = u.id WHERE s.token = ?
               AND s.expira_em > ? AND u.status = 'Ativo'""",
            (self.token(), int(time.time())),
        ).fetchone()

    def payload(self):
        if self.headers.get_content_type() != "application/json":
            raise ApiError(415, "Envie os dados como JSON.")
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 16000:
                raise ApiError(400, "Confira os dados do formulário.")
            data = json.loads(self.rfile.read(length))
        except (ValueError, UnicodeError) as err:
            raise ApiError(400, "Confira os dados do formulário.") from err
        if not isinstance(data, dict):
            raise ApiError(400, "Confira os dados do formulário.")
        return data

    def do_GET(self):
        path = urlsplit(self.path).path
        if path in STATIC:
            filename, mime = STATIC[path]
            self.send_bytes(200, (BASE / "static" / filename).read_bytes(), mime)
        elif path.startswith("/api/"):
            self.dispatch(path, None)
        else:
            self.send_json(404, {"erro": "Página não encontrada."})

    def do_POST(self):
        self.dispatch(urlsplit(self.path).path, self.payload)

    def dispatch(self, path, read_payload):
        try:
            data = read_payload() if read_payload else None
            with closing(connect()) as db, db:
                user = self.user(db)
                payload, cookie = (self.write_api(db, path, data, user) if read_payload
                                   else (self.read_api(db, path, user), None))
            self.send_json(200, payload, cookie)
        except ApiError as err:
            self.send_json(err.status, {"erro": str(err)})
        except sqlite3.Error as err:
            self.log_error("Erro do banco: %s", err)
            self.send_json(500, {"erro": "O banco de dados está indisponível. Tente novamente."})

    def read_api(self, db, path, user):
        if path == "/api/sessao":
            return {"usuario": dict(user) if user else None, "tipos": TYPES, "regioes": REGIONS}
        if path == "/api/vagas":
            return {"vagas": rows(db,
                """SELECT v.id, v.titulo, v.tipo_vaga, v.valor_dia, v.localizacao,
                          v.latitude, v.longitude, u.nome_completo AS contratante,
                          EXISTS (SELECT 1 FROM candidaturas_escrow c
                                  WHERE c.vaga_id = v.id AND c.trabalhador_id = ?) AS ja_candidatado
                   FROM vagas v JOIN usuarios u ON u.id = v.contratante_id
                   WHERE v.status_vaga = 'Ativa' AND u.status = 'Ativo' ORDER BY v.id DESC""",
                (user["id"] if user else None,))}
        if path == "/api/minhas-vagas":
            require(user, "Contratante", "Admin")
            return {"vagas": rows(db,
                """SELECT v.*, (SELECT COUNT(*) FROM candidaturas_escrow c WHERE c.vaga_id = v.id)
                          AS candidaturas FROM vagas v
                   WHERE v.contratante_id = ? OR ? = 'Admin' ORDER BY v.id DESC""",
                (user["id"], user["tipo_perfil"]))}
        if path == "/api/painel":
            require(user, "Admin")
            return {"usuarios": rows(db,
                """SELECT id, nome_completo, email, tipo_perfil, funcao_principal, status
                   FROM usuarios WHERE tipo_perfil <> 'Admin' ORDER BY id DESC"""),
                    "vagas": rows(db,
                """SELECT v.*, u.nome_completo AS contratante,
                          (SELECT COUNT(*) FROM candidaturas_escrow c WHERE c.vaga_id = v.id)
                          AS candidaturas
                   FROM vagas v JOIN usuarios u ON u.id = v.contratante_id ORDER BY v.id DESC""")}
        raise ApiError(404, "Página não encontrada.")

    def write_api(self, db, path, data, user):
        if path == "/api/perfil-demo":
            role = choose(data, "tipo_perfil", tuple(DEMO_EMAIL))
            account = db.execute(f"SELECT {USER_SUMMARY} FROM usuarios WHERE email = ? AND status = 'Ativo'",
                                 (DEMO_EMAIL[role],)).fetchone()
            if not account:
                raise ApiError(403, "Este perfil de demonstração está desativado.")
            return {"usuario": dict(account)}, self.session(db, account["id"])
        if path == "/api/sair":
            db.execute("DELETE FROM sessoes WHERE token = ?", (self.token(),))
            return {"usuario": None}, "trampoja=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0"
        if path == "/api/login":
            email = required_text(data, "email", "o e-mail", 100)
            password = required_text(data, "senha", "a senha de teste", 128)
            account = db.execute(
                f"SELECT {USER_SUMMARY}, senha_hash FROM usuarios WHERE email = ? AND status = 'Ativo'",
                (email,),
            ).fetchone()
            if not account or not account["senha_hash"]:
                raise ApiError(401, "Confira o e-mail e a senha de teste.")
            salt, digest = account["senha_hash"].split(":")
            if not secrets.compare_digest(password_hash(password, bytes.fromhex(salt)), digest):
                raise ApiError(401, "Confira o e-mail e a senha de teste.")
            return {"usuario": {key: account[key] for key in ("id", "nome_completo", "tipo_perfil")}}, self.session(db, account["id"])
        if path == "/api/cadastro":
            return self.register(db, data)
        if path == "/api/vagas":
            require(user, "Contratante")
            return {"id": self.save_vacancy(db, user, data)}, None

        match = re.fullmatch(r"/api/vagas/([1-9]\d{0,14})(?:/(candidatura|status))?", path)
        if match:
            vacancy_id = int(match[1])
            if match[2] == "candidatura":
                require(user, "Trabalhador")
                result = db.execute(
                    """INSERT INTO candidaturas_escrow (vaga_id, trabalhador_id)
                       SELECT v.id, ? FROM vagas v JOIN usuarios u ON u.id = v.contratante_id
                       WHERE v.id = ? AND v.status_vaga = 'Ativa' AND u.status = 'Ativo'
                       ON CONFLICT (vaga_id, trabalhador_id) DO NOTHING""",
                    (user["id"], vacancy_id),
                )
                if not result.rowcount and not db.execute(
                    "SELECT 1 FROM candidaturas_escrow WHERE vaga_id = ? AND trabalhador_id = ?",
                    (vacancy_id, user["id"]),
                ).fetchone():
                    raise ApiError(404, "Esta vaga não está mais disponível.")
                return {"ok": True}, None
            require(user, "Contratante", "Admin")
            if match[2] == "status":
                status = choose(data, "status_vaga", ("Ativa", "Arquivada"))
                self.update_vacancy(db, user, vacancy_id, "status_vaga = ?", (status,))
                return {"ok": True}, None
            return {"id": self.save_vacancy(db, user, data, vacancy_id)}, None

        match = re.fullmatch(r"/api/usuarios/([1-9]\d{0,14})/status", path)
        if match:
            require(user, "Admin")
            status = choose(data, "status", ("Ativo", "Inativo"))
            account_id = int(match[1])
            if db.execute("""UPDATE usuarios SET status = ? WHERE id = ? AND tipo_perfil <> 'Admin'
                             AND email NOT IN (?, ?)""",
                          (status, account_id, DEMO_EMAIL["Trabalhador"],
                           DEMO_EMAIL["Contratante"])).rowcount == 0:
                raise ApiError(400, "Os perfis de demonstração são fixos.")
            if status == "Inativo":
                db.execute("DELETE FROM sessoes WHERE usuario_id = ?", (account_id,))
            return {"ok": True}, None
        raise ApiError(404, "Página não encontrada.")

    def register(self, db, data):
        name = required_text(data, "nome_completo", "o nome", 100)
        phone = required_text(data, "telefone", "o telefone", 20)
        address = required_text(data, "endereco", "o bairro e a cidade", 150)
        email = required_text(data, "email", "o e-mail", 100).lower()
        role = choose(data, "tipo_perfil", ("Trabalhador", "Contratante"))
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise ApiError(400, "Informe um e-mail válido.")
        password = required_text(data, "senha", "a senha de teste", 128)
        if len(password) < 8:
            raise ApiError(400, "Use pelo menos oito caracteres na senha de teste.")
        salt = secrets.token_bytes(16)
        password_record = f"{salt.hex()}:{password_hash(password, salt)}"
        result = db.execute(
            """INSERT INTO usuarios (nome_completo, telefone, endereco, email, tipo_perfil, senha_hash)
               VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING""",
            (name, phone, address, email, role, password_record),
        )
        if not result.rowcount:
            raise ApiError(409, "Esse e-mail já foi cadastrado no protótipo.")
        account = {"id": result.lastrowid, "nome_completo": name, "tipo_perfil": role}
        return {"usuario": account}, self.session(db, result.lastrowid)

    def update_vacancy(self, db, user, vacancy_id, changes, parameters):
        result = db.execute(
            f"""UPDATE vagas SET {changes}
                WHERE id = ? AND (contratante_id = ? OR ? = 'Admin')""",
            (*parameters, vacancy_id, user["id"], user["tipo_perfil"]),
        )
        if not result.rowcount:
            raise ApiError(404, "Vaga não encontrada.")

    def save_vacancy(self, db, user, data, vacancy_id=None):
        title = required_text(data, "titulo", "o título", 100)
        category = choose(data, "tipo_vaga", TYPES)
        location = required_text(data, "localizacao", "o local de trabalho", 150)
        rate = data.get("valor_dia")
        if type(rate) is not int or not 1 <= rate <= 9999999999:
            raise ApiError(400, "Informe uma diária acima de zero.")
        values = (title, category, rate, location, *coordinates(location))
        if vacancy_id is None:
            return db.execute(
                """INSERT INTO vagas
                   (titulo, tipo_vaga, valor_dia, localizacao, latitude, longitude, contratante_id)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""", (*values, user["id"]),
            ).lastrowid
        self.update_vacancy(db, user, vacancy_id,
                            "titulo = ?, tipo_vaga = ?, valor_dia = ?, localizacao = ?, latitude = ?, longitude = ?",
                            values)
        return vacancy_id


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--host", choices=("127.0.0.1",), default="127.0.0.1")
    parser.add_argument("--strictPort", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    init_database()
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        print(f"Trampo Já disponível em http://127.0.0.1:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
