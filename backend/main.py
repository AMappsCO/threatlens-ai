from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from api import auth_routes, api_routes
from dotenv import load_dotenv

load_dotenv()

# Import models so tables are registered with Base before create_all
import models  # noqa: F401

Base.metadata.create_all(bind=engine)

app = FastAPI(title="ThreatLens AI Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router, prefix="/api/auth", tags=["auth"])
app.include_router(api_routes.router, prefix="/api", tags=["api"])


@app.get("/")
def read_root():
    return {"message": "Welcome to ThreatLens AI API"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
