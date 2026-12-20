from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_optimize_success():
    payload = {
        "vehicle_capacity_kg": 1000,
        "depot_lat": 23.2599,
        "depot_lng": 77.4126,
        "stops": [
            {"id": "s1", "address": "Indore", "latitude": 22.7196, "longitude": 75.8577, "demand_kg": 300},
            {"id": "s2", "address": "Sehore", "latitude": 23.2032, "longitude": 77.0844, "demand_kg": 200},
            {"id": "s3", "address": "Dewas", "latitude": 22.9676, "longitude": 76.0534, "demand_kg": 150},
        ],
    }
    res = client.post("/optimize", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["feasible"] is True
    assert data["optimized_stops"][0]["id"] == "s2"  # Sehore is closest to Bhopal


def test_optimize_capacity_infeasible():
    payload = {
        "vehicle_capacity_kg": 100,
        "depot_lat": 23.2599,
        "depot_lng": 77.4126,
        "stops": [
            {"id": "s1", "address": "Indore", "latitude": 22.7196, "longitude": 75.8577, "demand_kg": 300},
        ],
    }
    res = client.post("/optimize", json=payload)
    assert res.status_code == 422
