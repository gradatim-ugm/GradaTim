"""FastAPI entry point"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import settings

app = FastAPI(title="GradaTim Backend API")

# Frontend di domain lain (mis. Vercel) memanggil API langsung. Auth lewat header Bearer,
# bukan cookie → allow_credentials tidak perlu.
if settings.cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )

app.include_router(api_router, prefix="/api/v1")


@app.get("/health", include_in_schema=False)
def health() -> dict[str, str]:
    """Health check Render + target pinger agar server free tier tidak tidur. Sengaja tanpa DB."""
    return {"status": "ok"}
