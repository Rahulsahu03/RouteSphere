import math
from datetime import datetime, timezone, timedelta
from typing import Dict, Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="RouteSphere Tracking Service", version="1.0.0")

# In-memory projection store for fast stateless/unit verification (synced with PostgreSQL in production)
SEEN_EVENTS: Dict[str, dict] = {}
LATEST_POSITIONS: Dict[str, dict] = {}


class GPSEventIn(BaseModel):
    event_id: str = Field(..., min_length=4, max_length=128)
    tenant_id: str
    vehicle_id: str
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    speed_kmh: float = Field(default=0.0, ge=0, le=250)
    heading: float = Field(default=0.0, ge=0, le=360)
    occurred_at: datetime


class ETARequest(BaseModel):
    current_lat: float = Field(..., ge=-90, le=90)
    current_lng: float = Field(..., ge=-180, le=180)
    dest_lat: float = Field(..., ge=-90, le=90)
    dest_lng: float = Field(..., ge=-180, le=180)
    speed_kmh: float = Field(default=45.0, gt=0, le=150)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


@app.get("/health")
def health():
    return {"status": "ok", "service": "tracking-service"}


@app.post("/events", status_code=201)
def ingest_gps_event(evt: GPSEventIn):
    now = datetime.now(timezone.utc)
    occ = evt.occurred_at if evt.occurred_at.tzinfo else evt.occurred_at.replace(tzinfo=timezone.utc)

    if occ > now + timedelta(minutes=5):
        raise HTTPException(status_code=400, detail="FUTURE_TIMESTAMP: Event timestamp cannot be in the future")

    if evt.event_id in SEEN_EVENTS:
        return {"status": "DUPLICATE_IGNORED", "event_id": evt.event_id}

    SEEN_EVENTS[evt.event_id] = evt.model_dump()
    current: Optional[dict] = LATEST_POSITIONS.get(evt.vehicle_id)

    # Out-of-order protection: only update latest position if occurred_at >= current.occurred_at
    if current is None or occ >= current["occurred_at"]:
        LATEST_POSITIONS[evt.vehicle_id] = {
            "vehicle_id": evt.vehicle_id,
            "tenant_id": evt.tenant_id,
            "latitude": evt.latitude,
            "longitude": evt.longitude,
            "speed_kmh": evt.speed_kmh,
            "heading": evt.heading,
            "last_event_id": evt.event_id,
            "occurred_at": occ,
        }
        return {"status": "ACCEPTED", "latest_updated": True, "event_id": evt.event_id}

    return {"status": "ACCEPTED_OUT_OF_ORDER", "latest_updated": False, "event_id": evt.event_id}


@app.get("/latest/{vehicle_id}")
def get_latest(vehicle_id: str):
    pos = LATEST_POSITIONS.get(vehicle_id)
    if not pos:
        raise HTTPException(status_code=404, detail="Vehicle position not found")
    return pos


@app.post("/eta")
def calculate_eta(req: ETARequest):
    dist_km = round(haversine_km(req.current_lat, req.current_lng, req.dest_lat, req.dest_lng), 2)
    eta_minutes = round((dist_km / req.speed_kmh) * 60, 1)
    return {
        "distance_km": dist_km,
        "eta_minutes": eta_minutes,
        "estimated_arrival_utc": (datetime.now(timezone.utc) + timedelta(minutes=eta_minutes)).isoformat(),
    }


@app.get("/reports/fleet")
def fleet_report():
    return {
        "tracked_vehicles": len(LATEST_POSITIONS),
        "total_events_ingested": len(SEEN_EVENTS),
    }
