"""Servidor local do Trampo Já."""
import argparse
from contextlib import closing
import hashlib
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import storage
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
# Pontos de referência aproximados dos bairros.
REGIONS = {
    "São Paulo": {
        "Sé": (-23.5503, -46.6339),
        "Pinheiros": (-23.5671, -46.6987),
        "Santana": (-23.5094, -46.6271),
        "Tatuapé": (-23.5402, -46.5766),
        "Vila Mariana": (-23.5891, -46.6347),
        "Santo Amaro": (-23.6504, -46.7103),
        "Mooca": (-23.5567, -46.5987),
        "Lapa": (-23.5211, -46.7010),
        "Itaquera": (-23.5407, -46.4518),
        "Jabaquara": (-23.6490, -46.6414),
        "Ipiranga": (-23.5927, -46.6071),
        "Perdizes": (-23.5385, -46.6747),
    },
    "Guarulhos": {
        "Centro": (-23.4679, -46.5265),
        "Vila Galvão": (-23.4550, -46.5630),
        "Picanço": (-23.4455, -46.5395),
        "Macedo": (-23.4702, -46.5109),
        "Bonsucesso": (-23.4112, -46.4049),
        "Cumbica": (-23.4475, -46.4690),
        "Taboão": (-23.4337, -46.5031),
        "Jardim Maia": (-23.4528, -46.5301),
        "Vila Augusta": (-23.4817, -46.5456),
        "Jardim São João": (-23.3919, -46.4561),
    },
}
PUBLIC_ROLES = ("Trabalhador", "Contratante")
PAYMENT_STATES = {"Retido": "Sem pagamento", "Liberado": "Retido"}
DEMO_EMAIL = {role: f"{mail}@example.test" for role, mail in
              (("Trabalhador", "freelancer"), ("Contratante", "empresa"), ("Admin", "painel"))}
DEMO_PASSWORD = {
    "Trabalhador": "FreelaDemo2026!",
    "Contratante": "EmpresaDemo2026!",
    "Admin": "PainelDemo2026!",
}
DEMO_COMPANY = "Ponte Serviços e Eventos"
DEMO_VACANCIES = (
    ("Garçom para evento no sábado", TYPES[0], 15000, "Centro", "Guarulhos"),
    ("Diarista para escritório", TYPES[1], 12000, "Vila Galvão", "Guarulhos"),
    ("Auxiliar de estoque", TYPES[2], 18000, "Macedo", "Guarulhos"),
    ("Apoio em feira de design", TYPES[0], 19000, "Pinheiros", "São Paulo"),
    ("Recepcionista para evento", TYPES[3], 16000, "Tatuapé", "São Paulo"),
    ("Inventário de loja", TYPES[2], 17500, "Santo Amaro", "São Paulo"),
)
EXAMPLE_COMPANIES = (
    ("rua-cedro@example.test", "Rua do Cedro Eventos", (
        ("Montagem de estandes para feira", TYPES[0], 20500, "Sé", "São Paulo"),
        ("Apoio na produção de evento", TYPES[0], 19500, "Perdizes", "São Paulo"),
        ("Auxiliar de buffet", TYPES[0], 16500, "Vila Mariana", "São Paulo"),
        ("Controle de credenciais em feira", TYPES[3], 17000, "Jardim Maia", "Guarulhos"),
        ("Apoio de salão para recepção", TYPES[0], 14500, "Vila Galvão", "Guarulhos"),
        ("Organização de materiais para evento", TYPES[2], 17500, "Taboão", "Guarulhos"),
    )),
    ("rota-patio@example.test", "Rota do Pátio Logística", (
        ("Conferência de mercadorias", TYPES[2], 18500, "Mooca", "São Paulo"),
        ("Separação de pedidos", TYPES[2], 16000, "Itaquera", "São Paulo"),
        ("Etiquetagem de produtos", TYPES[2], 15500, "Ipiranga", "São Paulo"),
        ("Contagem de estoque", TYPES[2], 18500, "Cumbica", "Guarulhos"),
        ("Triagem de encomendas", TYPES[2], 17000, "Bonsucesso", "Guarulhos"),
        ("Apoio na organização de estoque", TYPES[2], 15500, "Jardim São João", "Guarulhos"),
    )),
    ("estacao-ipe@example.test", "Estação Ipê Serviços", (
        ("Organização de sala de treinamento", TYPES[1], 14000, "Santana", "São Paulo"),
        ("Apoio em loja de bairro", TYPES[3], 15500, "Lapa", "São Paulo"),
        ("Cadastro de materiais em planilha", TYPES[4], 15000, "Jabaquara", "São Paulo"),
        ("Apoio em recepção de visitantes", TYPES[3], 16500, "Vila Augusta", "Guarulhos"),
        ("Limpeza de espaço comercial", TYPES[1], 14500, "Centro", "Guarulhos"),
        ("Organização de arquivos", TYPES[4], 15000, "Picanço", "Guarulhos"),
    )),
)
SESSION_LIFETIME = 8 * 60 * 60
USER_SUMMARY = "id, nome_completo, tipo_perfil"


class ApiError(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


CLOUD = os.environ.get("VERCEL") == "1"


def connect():
    db = sqlite3.connect(":memory:" if CLOUD else DATABASE)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def init_database(db):
    db.executescript((BASE / "schema.sql").read_text(encoding="utf-8"))
    db.execute("BEGIN IMMEDIATE")
    fresh_demo = not db.execute("SELECT 1 FROM usuarios WHERE email = ?",
                                (DEMO_EMAIL["Admin"],)).fetchone()
    for name, role, function in (
        ("Freelancer Demo", "Trabalhador", "Atendimento"),
        (DEMO_COMPANY, "Contratante", "Contratação"),
        ("Painel Demo", "Admin", "Gestão"),
    ):
        account = db.execute("SELECT id, senha_hash FROM usuarios WHERE email = ? AND tipo_perfil = ?",
                             (DEMO_EMAIL[role], role)).fetchone()
        if account and not account["senha_hash"]:
            db.execute("UPDATE usuarios SET senha_hash = ? WHERE id = ?",
                       (hashed_record(secrets.token_urlsafe(36) if CLOUD else DEMO_PASSWORD[role]), account["id"]))
            db.execute("DELETE FROM sessoes WHERE usuario_id = ?", (account["id"],))
        elif fresh_demo and not account:
            db.execute(
                """INSERT INTO usuarios
                   (nome_completo, telefone, endereco, email, tipo_perfil, funcao_principal, senha_hash)
                   VALUES (?, '00000000000', 'Guarulhos, SP', ?, ?, ?, ?)""",
                (name, DEMO_EMAIL[role], role, function, hashed_record(secrets.token_urlsafe(36) if CLOUD else DEMO_PASSWORD[role])),
            )
    version = db.execute("PRAGMA user_version").fetchone()[0]
    columns = {column["name"] for column in db.execute("PRAGMA table_info(vagas)")}
    if version < 2:
        seed_example_catalog(db, version, fresh_demo, columns)
    if version < 3:
        for field in ("logradouro", "numero", "complemento", "cep"):
            if field not in columns:
                db.execute(f"ALTER TABLE vagas ADD COLUMN {field} TEXT NOT NULL DEFAULT ''")
    if version < 4:
        user_columns = {column["name"] for column in db.execute("PRAGMA table_info(usuarios)")}
        if "documento_hash" not in user_columns:
            db.execute("ALTER TABLE usuarios ADD COLUMN documento_hash TEXT")
    if version < 5:
        audit_columns = {column["name"] for column in db.execute("PRAGMA table_info(atividade)")}
        if "autor_id" not in audit_columns:
            db.execute("ALTER TABLE atividade ADD COLUMN autor_id INTEGER")
        if "detalhe" not in audit_columns:
            db.execute("ALTER TABLE atividade ADD COLUMN detalhe TEXT")
        db.execute("PRAGMA user_version = 5")


def seed_example_catalog(db, version, fresh_demo, columns):
    owner_id = db.execute("SELECT id FROM usuarios WHERE email = ?",
                          (DEMO_EMAIL["Contratante"],)).fetchone()["id"]
    if "vaga_exemplo" not in columns:
        db.execute("""ALTER TABLE vagas ADD COLUMN vaga_exemplo INTEGER NOT NULL DEFAULT 0
                      CHECK (vaga_exemplo IN (0, 1))""")
    db.execute("UPDATE usuarios SET nome_completo = ? WHERE id = ? AND nome_completo = 'Empresa Demo'",
               (DEMO_COMPANY, owner_id))
    if fresh_demo:
        insert_example_vacancies(db, owner_id, DEMO_VACANCIES)
    else:
        db.executemany(
            "UPDATE vagas SET vaga_exemplo = 1 WHERE contratante_id = ? AND titulo = ? AND localizacao = ?",
            [(owner_id, title, f"{bairro}, {city} – SP") for title, _, _, bairro, city in DEMO_VACANCIES],
        )
        if version == 0:
            insert_example_vacancies(db, owner_id, DEMO_VACANCIES[3:])
    for email, name, vacancies in EXAMPLE_COMPANIES:
        company = db.execute(
            """INSERT INTO usuarios (nome_completo, telefone, endereco, email, tipo_perfil)
               VALUES (?, '00000000000', 'São Paulo, SP', ?, 'Contratante')
               ON CONFLICT(email) DO NOTHING""", (name, email),
        )
        if company.rowcount:
            insert_example_vacancies(db, company.lastrowid, vacancies)


def insert_example_vacancies(db, owner_id, vacancies):
    db.executemany(
        """INSERT INTO vagas
           (contratante_id, titulo, tipo_vaga, valor_dia, localizacao, latitude, longitude, vaga_exemplo)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)""",
        [(owner_id, title, category, rate, f"{bairro}, {city} – SP", *REGIONS[city][bairro])
         for title, category, rate, bairro, city in vacancies],
    )


def rows(db, query, parameters=()):
    return [dict(row) for row in db.execute(query, parameters)]


def required_text(data, field, label, maximum):
    value = data.get(field)
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > maximum:
        raise ApiError(400, f"Informe {label} com até {maximum} caracteres.")
    return value.strip()


def optional_text(data, field, label, maximum):
    value = data.get(field, "")
    if not isinstance(value, str) or len(value.strip()) > maximum:
        raise ApiError(400, f"Informe {label} com até {maximum} caracteres.")
    return value.strip()


def registration_document(data, role):
    if role == "Trabalhador":
        label = "CPF"
        pattern = r"(?:[0-9]{11}|[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2})"
        weights = (range(10, 1, -1), range(11, 1, -1))
    else:
        label = "CNPJ"
        pattern = r"(?:[A-Z0-9]{12}[0-9]{2}|[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}/[A-Z0-9]{4}-[0-9]{2})"
        first = (5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2)
        weights = (first, (6, *first))
    value = required_text(data, label.lower(), f"o {label}", 18)
    if not re.fullmatch(pattern, value, flags=re.ASCII | re.IGNORECASE):
        raise ApiError(400, f"Confira o formato do {label}.")
    document = re.sub(r"[./-]", "", value).upper()
    expected = document[:-2]
    for row in weights:
        total = sum((ord(character) - ord("0")) * weight for character, weight in zip(expected, row))
        remainder = total % 11
        expected += str(0 if remainder < 2 else 11 - remainder)
    if expected != document or len(set(document)) == 1:
        raise ApiError(400, f"Confira os dígitos do {label}.")
    return document


def vacancy_address(data):
    street = optional_text(data, "logradouro", "a rua ou avenida", 150)
    number = optional_text(data, "numero", "o número", 15)
    complement = optional_text(data, "complemento", "o complemento", 120)
    postcode = optional_text(data, "cep", "o CEP", 9)
    if postcode:
        if not re.fullmatch(r"[0-9]{5}-?[0-9]{3}", postcode):
            raise ApiError(400, "Informe um CEP com oito dígitos.")
        postal_digits = postcode.replace("-", "")
        postcode = f"{postal_digits[:5]}-{postal_digits[5:]}"
    return street, number, complement, postcode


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


def location_fields(location):
    place = re.sub(r"\s*[,–—/-]\s*[sS][pP]\s*$", "", location)
    bairro, separator, city_text = place.rpartition(",")
    city_key = normalize(city_text.strip())
    city = next((name for name in REGIONS if normalize(name) == city_key), "")
    return (city, bairro.strip() if separator else "") if city else ("", location)


def coordinates(location):
    city, bairro = location_fields(location)
    return next((point for name, point in REGIONS.get(city, {}).items()
                 if normalize(name) == normalize(bairro)), (None, None))


def vacancy_rows(db, query, parameters=()):
    vacancies = rows(db, query, parameters)
    for vacancy in vacancies:
        vacancy["cidade"], vacancy["bairro"] = location_fields(vacancy["localizacao"])
        if vacancy["latitude"] is None or vacancy["longitude"] is None:
            vacancy["latitude"], vacancy["longitude"] = coordinates(vacancy["localizacao"])
    return vacancies


def derive_hash(value, salt):
    return hashlib.scrypt(value.encode(), salt=salt, n=16384, r=8, p=1).hex()


def hashed_record(value):
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}:{derive_hash(value, salt)}"


def require(user, *roles):
    if user is None or user["tipo_perfil"] not in roles:
        raise ApiError(403, "Acesse com um perfil autorizado para continuar.")


class TrampoJaRequests:
    def send_bytes(self, status, content, mime, cookie=None):
        headers = [
            ("Content-Type", mime),
            ("Content-Length", str(len(content))),
            ("Cache-Control", "no-store"),
            ("X-Content-Type-Options", "nosniff"),
            ("Content-Security-Policy",
             "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'"),
        ]
        if cookie:
            headers.append(("Set-Cookie", cookie + ("; Secure" if CLOUD else "")))
        self.respond(status, headers, content)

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
        if path.startswith("/api/"):
            self.dispatch(path, None)
        elif not CLOUD:
            root = (BASE / "dist").resolve()
            file = (root / (path.lstrip("/") or "index.html")).resolve()
            if root in file.parents and file.is_file():
                self.send_bytes(200, file.read_bytes(), mimetypes.guess_type(file.name)[0] or "application/octet-stream")
            else:
                self.send_json(404, {"erro": "Execute npm run build para gerar a interface."})
        else:
            self.send_json(404, {"erro": "Página não encontrada."})

    def do_POST(self):
        self.dispatch(urlsplit(self.path).path, self.payload)

    def dispatch(self, path, read_payload):
        try:
            data = read_payload() if read_payload else None
            for attempt in range(4):
                with closing(connect()) as db:
                    revision = None
                    migrated = False
                    if CLOUD:
                        content, revision = storage.read_snapshot()
                        if content:
                            db.deserialize(content)
                        if db.execute("PRAGMA user_version").fetchone()[0] < 5:
                            with db:
                                init_database(db)
                            migrated = True
                    with db:
                        user = self.user(db)
                        if read_payload:
                            before = db.total_changes
                            payload, cookie = self.write_api(db, path, data, user)
                            if db.total_changes > before:
                                self.audit(db, path, data, payload, user)
                        else:
                            payload, cookie = self.read_api(db, path, user), None
                    if CLOUD and (read_payload or migrated):
                        try:
                            storage.save_snapshot(db.serialize(), revision)
                        except storage.RevisionConflict:
                            if attempt == 3:
                                raise ApiError(409, "O banco recebeu outras alterações. Tente novamente.")
                            continue
                    break
            self.send_json(200, payload, cookie)
        except ApiError as err:
            self.send_json(err.status, {"erro": str(err)})
        except (sqlite3.Error, OSError) as err:
            self.log_error("Erro do banco: %s", err)
            self.send_json(500, {"erro": "O banco de dados está indisponível. Tente novamente."})

    def audit(self, db, path, data, payload, user):
        actions = {"/api/login": "Login realizado", "/api/sair": "Sessão encerrada",
                   "/api/cadastro": "Cadastro realizado", "/api/usuarios": "Conta criada",
                   "/api/vagas": "Vaga publicada"}
        action = actions.get(path)
        if not action:
            if path.endswith("/candidatura"):
                action = "Candidatura recebida"
            elif path.endswith("/pagamento"):
                action = "Pagamento simulado atualizado"
            elif path.startswith("/api/usuarios/"):
                action = "Status de conta atualizado"
            else:
                action = "Vaga atualizada"
        actor = user or payload.get("usuario")
        parts = path.strip("/").split("/")
        target_id = parts[2] if len(parts) > 2 else payload.get("id")
        detail = None
        if parts[1] == "vagas" and target_id:
            detail = f"Vaga #{target_id}"
        elif parts[1] == "candidaturas" and target_id:
            detail = f"Candidatura #{target_id}"
        elif parts[1] in ("usuarios", "cadastro"):
            target_id = target_id or payload["usuario"]["id"]
            detail = f"Conta #{target_id}"
        state = data.get("status_vaga") or data.get("status_pagamento") or data.get("status")
        if detail and isinstance(state, str) and parts[-1] in ("status", "pagamento"):
            detail += f" · {state}"
        db.execute("""INSERT INTO atividade (acao, perfil, recurso, autor_id, detalhe)
                      VALUES (?, ?, ?, ?, ?)""",
                   (action, actor["tipo_perfil"] if actor else "Visitante", path,
                    actor["id"] if actor else None, detail))


    def read_api(self, db, path, user):
        if path == "/api/sessao":
            return {"usuario": dict(user) if user else None, "tipos": TYPES, "regioes": REGIONS}
        if path == "/api/vagas":
            if user:
                require(user, "Trabalhador", "Admin")
            return {"vagas": vacancy_rows(db,
                """SELECT v.id, v.titulo, v.tipo_vaga, v.valor_dia, v.localizacao,
                          v.logradouro, v.numero, v.complemento, v.cep,
                          v.latitude, v.longitude, v.vaga_exemplo, u.nome_completo AS contratante,
                          c.id IS NOT NULL AS ja_candidatado, c.status_pagamento
                   FROM vagas v JOIN usuarios u ON u.id = v.contratante_id
                   LEFT JOIN candidaturas_escrow c ON c.vaga_id = v.id AND c.trabalhador_id = ?
                   WHERE v.status_vaga = 'Ativa' AND u.status = 'Ativo' ORDER BY v.id DESC""",
                (user["id"] if user else None,))}
        if path == "/api/minhas-candidaturas":
            require(user, "Trabalhador")
            return {"candidaturas": rows(db,
                """SELECT v.id AS vaga_id, v.titulo, v.valor_dia, v.localizacao,
                          v.logradouro, v.numero, v.complemento, v.cep,
                          u.nome_completo AS contratante, c.data_candidatura, c.status_pagamento,
                          (v.status_vaga = 'Ativa' AND u.status = 'Ativo') AS vaga_disponivel
                   FROM candidaturas_escrow c
                   JOIN vagas v ON v.id = c.vaga_id
                   JOIN usuarios u ON u.id = v.contratante_id
                   WHERE c.trabalhador_id = ? ORDER BY c.id DESC""", (user["id"],))}
        if path == "/api/minhas-vagas":
            require(user, "Contratante", "Admin")
            return {"vagas": vacancy_rows(db,
                """SELECT v.*, (SELECT COUNT(*) FROM candidaturas_escrow c WHERE c.vaga_id = v.id)
                          AS candidaturas FROM vagas v
                   WHERE v.contratante_id = ? OR ? = 'Admin' ORDER BY v.id DESC""",
                (user["id"], user["tipo_perfil"])),
                "candidatos": self.applicants(db, user)}
        history = re.fullmatch(r"/api/atividade(?:/([1-9][0-9]{0,17}))?", path)
        if history:
            require(user, "Admin")
            cursor = int(history[1]) if history[1] else None
            events = rows(db, """SELECT * FROM atividade WHERE ? IS NULL OR id < ?
                                 ORDER BY id DESC LIMIT 101""", (cursor, cursor))
            return {"eventos": events[:100], "mais": len(events) > 100,
                    "total": db.execute("SELECT COUNT(*) FROM atividade").fetchone()[0]}
        if path == "/api/painel":
            require(user, "Admin")
            return {"usuarios": rows(db,
                """SELECT id, nome_completo, email, tipo_perfil, funcao_principal, status
                   FROM usuarios ORDER BY id DESC"""),
                    "vagas": vacancy_rows(db,
                """SELECT v.*, u.nome_completo AS contratante,
                          (SELECT COUNT(*) FROM candidaturas_escrow c WHERE c.vaga_id = v.id)
                          AS candidaturas
                   FROM vagas v JOIN usuarios u ON u.id = v.contratante_id ORDER BY v.id DESC"""),
                    "candidatos": self.applicants(db, user)}
        raise ApiError(404, "Página não encontrada.")

    def applicants(self, db, user):
        return rows(db,
            """SELECT c.id, c.vaga_id, c.data_candidatura, c.status_pagamento, u.nome_completo, u.email,
                      u.telefone, u.endereco, u.funcao_principal
               FROM candidaturas_escrow c JOIN usuarios u ON c.trabalhador_id = u.id
               JOIN vagas v ON c.vaga_id = v.id
               WHERE v.contratante_id = ? OR ? = 'Admin'
               ORDER BY c.id DESC""",
            (user["id"], user["tipo_perfil"]))

    def write_api(self, db, path, data, user):
        if path == "/api/sair":
            db.execute("DELETE FROM sessoes WHERE token = ?", (self.token(),))
            return {"usuario": None}, "trampoja=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0"
        if path == "/api/login":
            email = required_text(data, "email", "o e-mail", 100)
            password = required_text(data, "senha", "a senha", 128)
            account = db.execute(
                f"SELECT {USER_SUMMARY}, senha_hash FROM usuarios WHERE email = ? AND status = 'Ativo'",
                (email,),
            ).fetchone()
            if not account or not account["senha_hash"]:
                raise ApiError(401, "Confira o e-mail e a senha.")
            salt, digest = account["senha_hash"].split(":")
            valid = secrets.compare_digest(derive_hash(password, bytes.fromhex(salt)), digest)
            if CLOUD and email.lower() in DEMO_EMAIL.values():
                secret = os.environ.get("TRAMPOJA_ADMIN_PASSWORD")
                valid = (account["tipo_perfil"] == "Admin" and secret and
                         secrets.compare_digest(password.encode(), secret.encode()))
            if not valid:
                raise ApiError(401, "Confira o e-mail e a senha.")
            if "tipo_perfil" in data and data["tipo_perfil"] != account["tipo_perfil"]:
                raise ApiError(401, "Este login pertence a outro tipo de perfil.")
            return {"usuario": {key: account[key] for key in ("id", "nome_completo", "tipo_perfil")}}, self.session(db, account["id"])
        if path == "/api/cadastro":
            if user:
                raise ApiError(403, "Saia da conta para fazer um novo cadastro ou use o painel administrativo.")
            account = self.register(db, data)
            return {"usuario": account}, self.session(db, account["id"])
        if path == "/api/usuarios":
            require(user, "Admin")
            return {"usuario": self.register(db, data, allow_admin=True)}, None
        if path == "/api/vagas":
            require(user, "Contratante", "Admin")
            owner_id = user["id"]
            if user["tipo_perfil"] == "Admin":
                owner_id = data.get("contratante_id")
                if type(owner_id) is not int or not 1 <= owner_id < 10**15:
                    raise ApiError(400, "Selecione a empresa responsável pela vaga.")
                db.execute("BEGIN IMMEDIATE")
                if not db.execute("""SELECT 1 FROM usuarios
                                     WHERE id = ? AND tipo_perfil = 'Contratante' AND status = 'Ativo'""",
                                  (owner_id,)).fetchone():
                    raise ApiError(400, "Selecione uma empresa ativa.")
            return {"id": self.save_vacancy(db, user, data, owner_id=owner_id)}, None

        payment = re.fullmatch(r"/api/candidaturas/([1-9]\d{0,14})/pagamento", path)
        if payment:
            require(user, "Admin")
            new_status = choose(data, "status_pagamento", tuple(PAYMENT_STATES))
            updated = db.execute(
                "UPDATE candidaturas_escrow SET status_pagamento = ? WHERE id = ? AND status_pagamento = ?",
                (new_status, int(payment[1]), PAYMENT_STATES[new_status]),
            )
            if not updated.rowcount:
                application = db.execute("SELECT status_pagamento FROM candidaturas_escrow WHERE id = ?",
                                         (int(payment[1]),)).fetchone()
                if application is None:
                    raise ApiError(404, "Candidatura não encontrada.")
                if application["status_pagamento"] != new_status:
                    raise ApiError(409, "O pagamento simulado está em outra etapa. Atualize a página.")
            return {"status_pagamento": new_status}, None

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
            require(user, "Admin")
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
            if db.execute("UPDATE usuarios SET status = ? WHERE id = ? AND tipo_perfil <> 'Admin'",
                          (status, account_id)).rowcount == 0:
                raise ApiError(404, "Perfil de empresa ou freelancer não encontrado.")
            if status == "Inativo":
                db.execute("DELETE FROM sessoes WHERE usuario_id = ?", (account_id,))
            return {"ok": True}, None
        raise ApiError(404, "Página não encontrada.")

    def register(self, db, data, *, allow_admin=False):
        name = required_text(data, "nome_completo", "o nome", 100)
        email = required_text(data, "email", "o e-mail", 100).lower()
        roles = (*PUBLIC_ROLES, "Admin") if allow_admin else PUBLIC_ROLES
        role = choose(data, "tipo_perfil", roles)
        phone, address, document = "", "", None
        if role != "Admin":
            phone = required_text(data, "telefone", "o telefone", 20)
            address = required_text(data, "endereco", "o bairro e a cidade", 150)
            document = registration_document(data, role)
        function = data.get("funcao_principal", "")
        if not isinstance(function, str) or len(function.strip()) > 100:
            raise ApiError(400, "Informe a área de atuação com até 100 caracteres.")
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise ApiError(400, "Informe um e-mail válido.")
        password = required_text(data, "senha", "a senha", 128)
        if len(password) < 8:
            raise ApiError(400, "Use pelo menos oito caracteres na senha.")
        result = db.execute(
            """INSERT INTO usuarios
               (nome_completo, telefone, endereco, email, tipo_perfil, senha_hash, funcao_principal, documento_hash)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING""",
            (name, phone, address, email, role, hashed_record(password), function.strip(),
             hashed_record(document) if document else None),
        )
        if not result.rowcount:
            raise ApiError(409, "Esse e-mail já foi cadastrado.")
        return {"id": result.lastrowid, "nome_completo": name, "tipo_perfil": role}

    def update_vacancy(self, db, user, vacancy_id, changes, parameters):
        result = db.execute(
            f"""UPDATE vagas SET {changes}
                WHERE id = ? AND (contratante_id = ? OR ? = 'Admin')""",
            (*parameters, vacancy_id, user["id"], user["tipo_perfil"]),
        )
        if not result.rowcount:
            raise ApiError(404, "Vaga não encontrada.")

    def save_vacancy(self, db, user, data, vacancy_id=None, *, owner_id=None):
        title = required_text(data, "titulo", "o título", 100)
        category = choose(data, "tipo_vaga", TYPES)
        if "cidade" in data or "bairro" in data:
            city = choose(data, "cidade", tuple(REGIONS))
            bairro = required_text(data, "bairro", "o bairro ou a região", 110)
            if "," in bairro:
                raise ApiError(400, "Informe o bairro e escolha a cidade separadamente.")
            location = f"{bairro}, {city} – SP"
        else:
            location = required_text(data, "localizacao", "o local de trabalho", 150)
        rate = data.get("valor_dia")
        if type(rate) is not int or not 1 <= rate <= 9999999999:
            raise ApiError(400, "Informe uma diária acima de zero.")
        address = vacancy_address(data)
        if vacancy_id is None or any(address):
            if not address[0]:
                raise ApiError(400, "Informe a rua ou avenida do local de trabalho.")
            if not re.fullmatch(r"[0-9]+(?:[ -]?[A-Za-z])?", address[1]):
                raise ApiError(400, "Informe o número do local de trabalho, como 120 ou 120A.")
        values = (title, category, rate, location, *coordinates(location))
        if vacancy_id is None:
            return db.execute(
                """INSERT INTO vagas
                   (titulo, tipo_vaga, valor_dia, localizacao, latitude, longitude,
                    logradouro, numero, complemento, cep, contratante_id)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""", (*values, *address, owner_id),
            ).lastrowid
        changes = "titulo = ?, tipo_vaga = ?, valor_dia = ?, localizacao = ?, latitude = ?, longitude = ?"
        if any(address):
            changes += ", logradouro = ?, numero = ?, complemento = ?, cep = ?"
            values += address
        self.update_vacancy(db, user, vacancy_id, changes, values)
        return vacancy_id


class Handler(TrampoJaRequests, BaseHTTPRequestHandler):
    server_version = "TrampoJa"

    def respond(self, status, headers, content):
        self.send_response(status)
        for name, value in headers:
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(content)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--host", choices=("127.0.0.1",), default="127.0.0.1")
    parser.add_argument("--strictPort", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    with closing(connect()) as db, db:
        init_database(db)
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        print(f"Trampo Já disponível em http://127.0.0.1:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
