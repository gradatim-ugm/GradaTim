"""Konfigurasi deploy: normalisasi DATABASE_URL, CORS, dan health check."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import Settings


@pytest.mark.parametrize("masuk, keluar", [
    ("postgres://u:p@h/db", "postgresql+psycopg://u:p@h/db"),
    ("postgresql://u:p@h/db?sslmode=require&channel_binding=require",
     "postgresql+psycopg://u:p@h/db?sslmode=require&channel_binding=require"),
    ("postgresql+psycopg://u:p@h/db", "postgresql+psycopg://u:p@h/db"),
    ("sqlite:///./test.db", "sqlite:///./test.db"),
])
def test_database_url_diarahkan_ke_psycopg3(masuk, keluar):
    assert Settings(DATABASE_URL=masuk, _env_file=None).DATABASE_URL == keluar


@pytest.mark.parametrize("nilai, daftar", [
    ("", []),
    ("https://gradatim.vercel.app/", ["https://gradatim.vercel.app"]),
    (" https://a.app , http://localhost:3000,", ["https://a.app", "http://localhost:3000"]),
])
def test_cors_origins_dari_string_dipisah_koma(nilai, daftar):
    assert Settings(CORS_ORIGINS=nilai, _env_file=None).cors_origins == daftar


def _app_dengan_cors(monkeypatch, origins: str) -> FastAPI:
    """Muat ulang app.main dengan CORS_ORIGINS tertentu (middleware dipasang saat import)."""
    import importlib

    from app.core import config
    import app.main as main

    monkeypatch.setattr(config.settings, "CORS_ORIGINS", origins)
    return importlib.reload(main).app


def test_preflight_cors_untuk_origin_terdaftar(monkeypatch):
    client = TestClient(_app_dengan_cors(monkeypatch, "https://gradatim.vercel.app"))
    res = client.options("/api/v1/auth/login", headers={
        "Origin": "https://gradatim.vercel.app",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,content-type",
    })
    assert res.status_code == 200
    assert res.headers["access-control-allow-origin"] == "https://gradatim.vercel.app"

    asing = client.options("/api/v1/auth/login", headers={
        "Origin": "https://jahat.example", "Access-Control-Request-Method": "POST"})
    assert "access-control-allow-origin" not in asing.headers


def test_tanpa_cors_origins_tidak_ada_header_cors(monkeypatch):
    client = TestClient(_app_dengan_cors(monkeypatch, ""))
    res = client.get("/health", headers={"Origin": "https://gradatim.vercel.app"})
    assert res.status_code == 200 and res.json() == {"status": "ok"}
    assert "access-control-allow-origin" not in res.headers
