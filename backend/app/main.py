from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.db.initialize import initialize_database
from app.routers.admin_shelters import router as admin_shelters_router
from app.routers.animals import router as animals_router
from app.routers.campaigns import router as campaigns_router
from app.routers.donations import router as donations_router
from app.routers.insights import router as insights_router
from app.routers.shelters import router as shelters_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_database()
    yield


app = FastAPI(
    title="PawFund AI API",
    description="AI-powered animal rescue fundraising platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.include_router(campaigns_router)
app.include_router(animals_router)
app.include_router(shelters_router)
app.include_router(admin_shelters_router)
app.include_router(donations_router)
app.include_router(insights_router)


@app.get("/")
def root():
    return {
        "message": "Welcome to PawFund AI",
        "status": "running",
    }


@app.get("/api/v1/health")
def health_check():
    return {
        "status": "healthy",
        "service": "pawfund-ai-backend",
    }
