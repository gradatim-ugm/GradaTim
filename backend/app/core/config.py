"""Pydantic Settings (.env loader)"""

from datetime import time

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./test.db"
    SECRET_KEY: str = "secret"

    # JWT (Auth) — wajib diganti di .env untuk deploy
    JWT_SECRET_KEY: str = "change-me"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # LLM (Goal Decomposition) — provider apa pun yang kompatibel dengan OpenAI API.
    # Default: Google Gemini. Ganti provider cukup lewat .env, tanpa ubah kode.
    LLM_API_KEY: str | None = None
    LLM_BASE_URL: str | None = "https://generativelanguage.googleapis.com/v1beta/openai/"
    LLM_MODEL: str = "gemini-3.5-flash-lite"

    # Jam aktif harian (D10): waktu luang = jam aktif − kegiatan rutin − agenda. Bukan input user.
    JAM_AKTIF_MULAI: time = time(6, 0)
    JAM_AKTIF_SELESAI: time = time(22, 0)

    # Status sesi hanya boleh diubah sampai sekian jam setelah sesi berakhir (label dataset, docs/AI.md §2)
    KONFIRMASI_BATAS_JAM: int = 48

    # Peluang tiap task ditempatkan di slot acak saat penjadwalan goal (eksplorasi, docs/AI.md §2).
    # 0 = mati (default: tes & produksi). Dogfooding: 0.2, peserta diberi tahu secara umum.
    EKSPLORASI_RASIO: float = Field(0.0, ge=0.0, le=1.0)

    # Folder model personalisasi (model_A.json = penjadwal, model_B.json = rekomendasi hari ini), hasil
    # `python -m ai_model.personalisasi.evaluasi ... --simpan-model <folder>`. Kosong / file tidak ada =
    # aplikasi memakai heuristik seperti biasa. Model dari data tiruan ditolak kecuali IZINKAN_MODEL_TIRUAN.
    MODEL_PERSONALISASI_DIR: str = ""
    IZINKAN_MODEL_TIRUAN: bool = False

    # Origin frontend yang boleh memanggil API langsung dari browser (CORS), dipisah koma.
    # Contoh: "https://gradatim.vercel.app,http://localhost:3000". Kosong = CORS mati
    # (frontend lewat proxy Next.js / satu domain di balik reverse proxy).
    CORS_ORIGINS: str = ""

    @field_validator("DATABASE_URL")
    @classmethod
    def _pakai_driver_psycopg3(cls, url: str) -> str:
        """URL dari Neon/Supabase/Render (`postgres://` atau `postgresql://`) membuat SQLAlchemy mencari
        psycopg2, padahal yang terpasang psycopg 3 → arahkan ke `postgresql+psycopg://`."""
        for awalan in ("postgres://", "postgresql://"):
            if url.startswith(awalan):
                return "postgresql+psycopg://" + url[len(awalan):]
        return url

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]

    # extra="ignore": variabel lama di .env (mis. OPENAI_API_KEY) tidak bikin crash
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
