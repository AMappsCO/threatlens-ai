import os
import json
from datetime import datetime, timedelta

import requests
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func as sql_func

from database import get_db
from models import ThreatRecord
from api.auth import get_current_user

# ── LangChain imports ─────────────────────────────────────────────────────────
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS
from langchain_text_splitters import RecursiveCharacterTextSplitter

load_dotenv()

router = APIRouter()

# ── Paths ─────────────────────────────────────────────────────────────────────
# __file__ = backend/api/routes.py → parent = backend/api/ → parent = backend/
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VECTORSTORE_DIR = os.path.join(BACKEND_DIR, "vectorstore")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = "gemini-2.0-flash"



# ── Embeddings & Vector Store ─────────────────────────────────────────────────
embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")

text_splitter = RecursiveCharacterTextSplitter(
    chunk_size=500,
    chunk_overlap=50,
    length_function=len,
)


def load_vectorstore():
    """Load FAISS index from disk if it exists."""
    index_path = os.path.join(VECTORSTORE_DIR, "index.faiss")
    if os.path.exists(index_path):
        return FAISS.load_local(
            VECTORSTORE_DIR, embeddings, allow_dangerous_deserialization=True
        )
    return None


vectorstore = load_vectorstore()


# ── Gemini helper ─────────────────────────────────────────────────────────────
import time

# Models to try in order (flash-lite has highest free-tier quota)
GEMINI_MODELS = [
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-1.5-flash",
]


def call_gemini(prompt: str, retries: int = 3) -> str:
    """Call Google Gemini API with retry + exponential backoff on 429."""
    api_key = os.getenv("GEMINI_API_KEY", "")
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.3,
            "maxOutputTokens": 2048,
        },
    }

    for model in GEMINI_MODELS:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model}:generateContent?key={api_key}"
        )
        wait = 2  # initial backoff seconds
        for attempt in range(retries):
            try:
                resp = requests.post(url, json=payload, timeout=60)
                if resp.status_code == 429:
                    # Rate limited — wait and retry
                    retry_after = int(resp.headers.get("Retry-After", wait))
                    print(f"[Gemini] 429 on {model}, waiting {retry_after}s (attempt {attempt+1}/{retries})")
                    time.sleep(retry_after)
                    wait *= 2  # exponential backoff
                    continue
                resp.raise_for_status()
                data = resp.json()
                return data["candidates"][0]["content"]["parts"][0]["text"]
            except requests.exceptions.HTTPError as e:
                if resp.status_code == 429 and attempt < retries - 1:
                    continue
                break  # try next model
            except Exception:
                break  # try next model

    return (
        "⚠️ The Gemini API is currently rate-limited (free tier quota exceeded). "
        "Please wait 1-2 minutes and try again. "
        "Tip: Avoid sending many requests in quick succession."
    )

# ── Schemas ───────────────────────────────────────────────────────────────────
class ChatRequest(BaseModel):
    query: str


# ── /chat — RAG-powered Q&A ──────────────────────────────────────────────────
@router.post("/chat")
def chat(req: ChatRequest, user=Depends(get_current_user)):
    global vectorstore

    query = req.query.strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query cannot be empty")

    sources = []
    context = ""

    # Retrieve relevant chunks from FAISS
    if vectorstore is not None:
        try:
            docs = vectorstore.similarity_search(query, k=4)
            sources = [doc.page_content for doc in docs]
            context = "\n\n".join(sources)
        except Exception:
            pass

    # Build RAG prompt
    if context:
        prompt = (
            "You are ThreatLens AI, a cybersecurity analyst assistant. "
            "Use the following context retrieved from the user's security documents "
            "to answer the question. If the context doesn't contain the answer, "
            "say so clearly but still try to help.\n\n"
            f"Context:\n{context}\n\n"
            f"Question: {query}"
        )
    else:
        prompt = (
            "You are ThreatLens AI, a cybersecurity analyst assistant. "
            "No documents have been uploaded to the knowledge base yet. "
            "Answer the following question using your general cybersecurity knowledge.\n\n"
            f"Question: {query}"
        )

    response = call_gemini(prompt)
    return {"response": response, "sources": sources}


# ── /upload_log — File upload + threat analysis + FAISS indexing ──────────────
@router.post("/upload_log")
async def upload_log(
    file: UploadFile = File(...),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    global vectorstore

    content = await file.read()
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        text = content.decode("latin-1")

    if not text.strip():
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    # ── 1. Index into FAISS ───────────────────────────────────────────────────
    chunks = text_splitter.split_text(text)
    if chunks:
        if vectorstore is None:
            vectorstore = FAISS.from_texts(chunks, embeddings)
        else:
            vectorstore.add_texts(chunks)
        # Persist to disk
        vectorstore.save_local(VECTORSTORE_DIR)

    # ── 2. Analyze threats via Gemini ─────────────────────────────────────────
    analysis_prompt = (
        "You are a cybersecurity threat analyst. Analyze the following log content "
        "and identify any security threats, anomalies, or suspicious patterns.\n\n"
        "For each threat found, provide a JSON array of objects with these fields:\n"
        '- "threat_type": short name (e.g. "SQL Injection", "Brute Force", "Malware")\n'
        '- "severity": "Red" (critical), "Yellow" (warning), or "Green" (informational)\n'
        '- "description": detailed explanation\n'
        '- "mitigation": recommended actions\n\n'
        "Return ONLY the JSON array, no other text.\n\n"
        f"Log content:\n{text[:4000]}"
    )

    raw_response = call_gemini(analysis_prompt)

    # Parse the JSON from Gemini's response
    threats = []
    try:
        # Strip markdown code fences if present
        cleaned = raw_response.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned[3:]
            if cleaned.endswith("```"):
                cleaned = cleaned[:-3]
            cleaned = cleaned.strip()

        threats = json.loads(cleaned)
        if not isinstance(threats, list):
            threats = [threats]
    except (json.JSONDecodeError, IndexError):
        threats = [
            {
                "threat_type": "Analysis Complete",
                "severity": "Green",
                "description": raw_response[:500],
                "mitigation": "Review the analysis above for any recommendations.",
            }
        ]

    # ── 3. Save threats to database for dashboard ─────────────────────────────
    for t in threats:
        record = ThreatRecord(
            threat_type=t.get("threat_type", "Unknown"),
            severity=t.get("severity", "Green"),
            description=t.get("description", ""),
            mitigation=t.get("mitigation", ""),
            source_filename=file.filename,
        )
        db.add(record)
    db.commit()

    return threats


# ── /dashboard/stats — Real aggregated data ──────────────────────────────────
@router.get("/dashboard/stats")
def dashboard_stats(user=Depends(get_current_user), db: Session = Depends(get_db)):
    """Return real stats from the ThreatRecord table."""

    # ── KPI Cards ─────────────────────────────────────────────────────────────
    total_threats = db.query(ThreatRecord).count()
    high_risk = (
        db.query(ThreatRecord).filter(ThreatRecord.severity == "Red").count()
    )
    # "Active incidents" = threats from the last 24 hours
    since_24h = datetime.utcnow() - timedelta(hours=24)
    active_incidents = (
        db.query(ThreatRecord)
        .filter(ThreatRecord.detected_at >= since_24h)
        .count()
    )
    # "Recent alerts" = threats from the last 7 days
    since_7d = datetime.utcnow() - timedelta(days=7)
    recent_alerts = (
        db.query(ThreatRecord)
        .filter(ThreatRecord.detected_at >= since_7d)
        .count()
    )

    # ── Weekly Trends (last 7 days) ───────────────────────────────────────────
    day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    trends = []
    for i in range(6, -1, -1):
        day = datetime.utcnow() - timedelta(days=i)
        day_start = day.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day_start + timedelta(days=1)
        count = (
            db.query(ThreatRecord)
            .filter(
                ThreatRecord.detected_at >= day_start,
                ThreatRecord.detected_at < day_end,
            )
            .count()
        )
        trends.append({"name": day_names[day.weekday()], "threats": count})

    # ── Attack Categories ─────────────────────────────────────────────────────
    category_rows = (
        db.query(ThreatRecord.threat_type, sql_func.count(ThreatRecord.id))
        .group_by(ThreatRecord.threat_type)
        .order_by(sql_func.count(ThreatRecord.id).desc())
        .limit(5)
        .all()
    )
    categories = [{"name": row[0], "value": row[1]} for row in category_rows]

    # If no data at all, return zeros so the frontend doesn't break
    if not categories:
        categories = [{"name": "No Data", "value": 0}]

    return {
        "cards": {
            "total_threats": total_threats,
            "active_incidents": active_incidents,
            "high_risk": high_risk,
            "recent_alerts": recent_alerts,
        },
        "trends": trends,
        "categories": categories,
    }
