
from fastapi import FastAPI

from app.routers.campaigns import router as campaigns_router

app = FastAPI(
    title="PawFund AI API",
    description="AI-powered animal rescue fundraising platform",
    version="1.0.0",
)


app.include_router(campaigns_router)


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
