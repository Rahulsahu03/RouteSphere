from datetime import datetime, timezone, timedelta
from fastapi.testclient import TestClient
from app.main import app, SEEN_EVENTS, LATEST_POSITIONS

client = TestClient(app)


def setup_function():
    SEEN_EVENTS.clear()
    LATEST_POSITIONS.clear()


def test_gps_ingestion_and_duplicate():
    now = datetime.now(timezone.utc).isoformat()
    payload = {
        "event_id": "evt-001",
        "tenant_id": "t1",
        "vehicle_id": "v1",
        "latitude": 23.2599,
        "longitude": 77.4126,
        "speed_kmh": 55,
        "occurred_at": now,
    }
    res1 = client.post("/events", json=payload)
    assert res1.status_code == 201
    assert res1.json()["status"] == "ACCEPTED"

    res2 = client.post("/events", json=payload)
    assert res2.status_code == 201
    assert res2.json()["status"] == "DUPLICATE_IGNORED"


def test_out_of_order_event_does_not_overwrite_latest():
    t_new = datetime.now(timezone.utc)
    t_old = t_new - timedelta(minutes=10)

    client.post(
        "/events",
        json={
            "event_id": "evt-new",
            "tenant_id": "t1",
            "vehicle_id": "v1",
            "latitude": 22.7196,
            "longitude": 75.8577,
            "occurred_at": t_new.isoformat(),
        },
    )
    res_old = client.post(
        "/events",
        json={
            "event_id": "evt-old",
            "tenant_id": "t1",
            "vehicle_id": "v1",
            "latitude": 23.2599,
            "longitude": 77.4126,
            "occurred_at": t_old.isoformat(),
        },
    )
    assert res_old.json()["status"] == "ACCEPTED_OUT_OF_ORDER"
    assert res_old.json()["latest_updated"] is False

    latest = client.get("/latest/v1").json()
    assert latest["last_event_id"] == "evt-new"


def test_future_timestamp_rejected():
    future = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
    res = client.post(
        "/events",
        json={
            "event_id": "evt-future",
            "tenant_id": "t1",
            "vehicle_id": "v1",
            "latitude": 23.2599,
            "longitude": 77.4126,
            "occurred_at": future,
        },
    )
    assert res.status_code == 400
