 # This file contains Pydantic models.
# These models define the shape of the data for our API (for request and response).

from pydantic import BaseModel
from datetime import datetime
from typing import Dict, Any


# -------------------------------
# Existing violation models
# -------------------------------

class ViolationCreate(BaseModel):
    license_plate: str
    video_path: str


class Violation(ViolationCreate):
    id: int
    timestamp: datetime

    class Config:
        from_attributes = True


# -------------------------------
# NEW: Traffic Processing Schemas
# -------------------------------

class VideoMap(BaseModel):
    top: str
    top_y: int
    right: str
    right_y: int
    bottom: str
    bottom_y: int
    left: str
    left_y: int


class ProcessingResult(BaseModel):
    vehicle_widths: Dict[str, Any]
    vehicle_counts: Dict[str, Any]
    signal_times: Dict[str, int]
    waiting_times: Dict[str, int]
    line_positions: Dict[str, int]


class EmergencyRequest(BaseModel):
    video_path: str
# -------------------------------
# NEW: Lane Violation Detection Schemas
# -------------------------------

from typing import List

class SignalStatusItem(BaseModel):
    status: str
    start_time: str
    end_time: str


class SignalStatus(BaseModel):
    st_time: str
    signal_status: List[SignalStatusItem]


class LaneViolationRequest(BaseModel):
    video_path: str
    stop_line_y: int
    signal_status: SignalStatus


class LaneViolationResult(BaseModel):
    status: str
    violations: List[str]
    count: int
    message: str
