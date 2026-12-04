"""Persist a small SQLite database in private Blob storage with optimistic concurrency."""
import os
import re
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


class RevisionConflict(Exception):
    pass


def location():
    token = os.environ["BLOB_READ_WRITE_TOKEN"]
    store = token.split("_")[3]
    if not re.fullmatch(r"[A-Za-z0-9]+", store):
        raise ValueError("Invalid Blob store ID")
    environment = os.environ.get("VERCEL_ENV", "development")
    # Preview databases never share the production file.
    path = f"database/{environment}.sqlite3"
    return token, store.lower(), path


def read_snapshot():
    token, store, path = location()
    request = Request(f"https://{store}.private.blob.vercel-storage.com/{path}?cache=0",
                      headers={"Authorization": f"Bearer {token}"})
    try:
        with urlopen(request, timeout=10) as result:
            revision = result.headers.get("ETag")
            if not revision:
                raise OSError("Missing storage revision")
            return result.read(), revision
    except HTTPError as error:
        if error.code == 404:
            return None, None
        raise


def save_snapshot(content, revision):
    token, _, path = location()
    headers = {"Authorization": f"Bearer {token}", "x-api-version": "13",
               "x-vercel-blob-access": "private", "x-add-random-suffix": "0",
               "x-content-type": "application/octet-stream",
               "x-allow-overwrite": "1" if revision else "0"}
    if revision:
        headers["x-if-match"] = revision
    request = Request("https://vercel.com/api/blob?" + urlencode({"pathname": path}),
                      data=content, headers=headers, method="PUT")
    try:
        with urlopen(request, timeout=15):
            pass
    except HTTPError as error:
        if error.code in (409, 412) or (error.code == 400 and not revision and b"already exists" in error.read().lower()):
            raise RevisionConflict from error
        raise
