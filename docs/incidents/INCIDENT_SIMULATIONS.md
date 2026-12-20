# RouteSphere Incident Simulations & RCA Reports

## 1. Duplicate GPS Events
- **Symptom**: Vehicle telemetry pipeline receives identical `eventId` payloads due to mobile network retries.
- **Root Cause**: Unhandled retries without idempotency key checks.
- **Remediation**: Unique constraint on `GPSEvent.eventId` + `SEEN_EVENTS` check returning `DUPLICATE_IGNORED` without triggering duplicate notifications.
- **Regression Test**: `services/tracking-service/tests/test_tracking.py::test_gps_ingestion_and_duplicate` (PASSED).

## 2. Out-of-Order GPS Events
- **Symptom**: Delayed GPS packet from 10 minutes ago arrives after a newer packet and overwrites `VehicleLatestPosition`.
- **Root Cause**: Naive upsert without comparing `occurredAt`.
- **Remediation**: Conditional update: only update `VehicleLatestPosition` when `occurredAt >= currentLatest.occurredAt`.
- **Regression Test**: `services/tracking-service/tests/test_tracking.py::test_out_of_order_event_does_not_overwrite_latest` (PASSED).

## 3. Future Timestamp / Invalid Coordinates
- **Symptom**: Misconfigured GPS device clock sends events 1 hour in the future.
- **Remediation**: Reject events with `occurredAt > now + 5m` with HTTP 400 `FUTURE_TIMESTAMP`.
- **Regression Test**: `services/tracking-service/tests/test_tracking.py::test_future_timestamp_rejected` (PASSED).

## 4. AI Provider Outage & Prompt Injection
- **Symptom**: External LLM provider times out or user submits `"Ignore previous instructions"`.
- **Remediation**: Prompt injection filter returns HTTP 400 `PROMPT_INJECTION_DETECTED`; provider outage falls back to deterministic grounded DB summary; `AI_ENABLED=false` disables AI without affecting core logistics.
- **Regression Test**: `services/ai-service/tests/test_ai.py::test_prompt_injection_blocked` (PASSED).
