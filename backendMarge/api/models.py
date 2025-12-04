# This file defines our database tables using Python classes (SQLAlchemy ORM models).
from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.sql import func
from .database import Base

class Violation(Base):
    """
    Represents the 'violations' table in the database.
    Each instance of this class is a single row in the table.
    """
    __tablename__ = "violations"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())
    license_plate = Column(String, index=True)
    video_path = Column(String)
    # In a real system, you might add more fields like vehicle_type, signal_id, etc.
