import math
from typing import List, Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="RouteSphere Route Optimizer", version="1.0.0")


class StopInput(BaseModel):
    id: str
    stop_type: str = Field(default="DELIVERY", pattern="^(PICKUP|DELIVERY)$")
    address: str
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    demand_kg: float = Field(default=0, ge=0)
    window_start_min: Optional[int] = Field(default=None, ge=0)
    window_end_min: Optional[int] = Field(default=None, ge=0)


class OptimizeRequest(BaseModel):
    vehicle_capacity_kg: float = Field(..., gt=0)
    depot_lat: float = Field(..., ge=-90, le=90)
    depot_lng: float = Field(..., ge=-180, le=180)
    average_speed_kmh: float = Field(default=45.0, gt=0, le=150)
    apply_two_opt: bool = True
    stops: List[StopInput] = Field(..., min_length=1)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def total_route_distance(depot_lat: float, depot_lng: float, stops: List[StopInput]) -> float:
    if not stops:
        return 0.0
    dist = haversine_km(depot_lat, depot_lng, stops[0].latitude, stops[0].longitude)
    for i in range(len(stops) - 1):
        dist += haversine_km(stops[i].latitude, stops[i].longitude, stops[i + 1].latitude, stops[i + 1].longitude)
    return dist


@app.get("/health")
def health():
    return {"status": "ok", "service": "route-optimizer"}


@app.post("/optimize")
def optimize_route(req: OptimizeRequest):
    total_demand = sum(s.demand_kg for s in req.stops)
    if total_demand > req.vehicle_capacity_kg:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "CAPACITY_INFEASIBLE",
                "message": f"Total demand ({total_demand} kg) exceeds vehicle capacity ({req.vehicle_capacity_kg} kg)",
            },
        )

    # Nearest-neighbor heuristic
    remaining = list(req.stops)
    ordered: List[StopInput] = []
    curr_lat, curr_lng = req.depot_lat, req.depot_lng

    while remaining:
        nearest_idx = min(
            range(len(remaining)),
            key=lambda idx: haversine_km(curr_lat, curr_lng, remaining[idx].latitude, remaining[idx].longitude),
        )
        chosen = remaining.pop(nearest_idx)
        ordered.append(chosen)
        curr_lat, curr_lng = chosen.latitude, chosen.longitude

    # Optional 2-opt improvement (heuristic, not guaranteed globally optimal)
    if req.apply_two_opt and len(ordered) >= 4:
        improved = True
        best_dist = total_route_distance(req.depot_lat, req.depot_lng, ordered)
        while improved:
            improved = False
            for i in range(len(ordered) - 1):
                for j in range(i + 2, len(ordered)):
                    candidate = ordered[: i + 1] + list(reversed(ordered[i + 1 : j + 1])) + ordered[j + 1 :]
                    cand_dist = total_route_distance(req.depot_lat, req.depot_lng, candidate)
                    if cand_dist + 1e-6 < best_dist:
                        ordered = candidate
                        best_dist = cand_dist
                        improved = True

    total_km = round(total_route_distance(req.depot_lat, req.depot_lng, ordered), 2)
    est_minutes = round((total_km / req.average_speed_kmh) * 60, 1)

    return {
        "feasible": True,
        "algorithm": "nearest-neighbor+2opt" if req.apply_two_opt else "nearest-neighbor",
        "note": "Heuristic solution; not guaranteed globally optimal.",
        "total_distance_km": total_km,
        "estimated_minutes": est_minutes,
        "total_demand_kg": total_demand,
        "optimized_stops": [s.model_dump() for s in ordered],
    }
