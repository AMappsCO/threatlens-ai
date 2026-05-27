from sqlalchemy import Column, Integer, String, DateTime, Text
from sqlalchemy.sql import func
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)


class ThreatRecord(Base):
    """Stores every threat detected during log analysis for dashboard stats."""
    __tablename__ = "threat_records"

    id = Column(Integer, primary_key=True, index=True)
    threat_type = Column(String, nullable=False)          # e.g. "SQL Injection"
    severity = Column(String, nullable=False)              # "Red", "Yellow", "Green"
    description = Column(Text, nullable=True)
    mitigation = Column(Text, nullable=True)
    source_filename = Column(String, nullable=True)        # original uploaded file
    detected_at = Column(DateTime, server_default=func.now(), nullable=False)
