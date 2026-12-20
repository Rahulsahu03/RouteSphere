import os
import time
from typing import List, Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="RouteSphere AI & Agent Service", version="1.0.0")

AI_PROVIDER = os.getenv("AI_PROVIDER", "mock")
PROMPT_VERSION = "v1.0.0"

# Synthetic tenant-scoped knowledge base for deterministic retrieval
KNOWLEDGE_BASE = [
    {
        "id": "doc-sop-01",
        "tenant_id": "routesphere-logistics",
        "access_scope": "ALL",
        "is_revoked": False,
        "title": "Bhopal-Indore Corridor SOP",
        "source_ref": "doc://sop/bhopal-indore-v1",
        "content": "Standard transit time between Bhopal Central Hub and Indore Central Hub via NH-46/NH-52 is 3.5 to 4.5 hours. Delays > 45 mins trigger DELAYED status.",
    },
    {
        "id": "doc-revoked-01",
        "tenant_id": "routesphere-logistics",
        "access_scope": "ALL",
        "is_revoked": True,
        "title": "Deprecated 2024 Tariff",
        "source_ref": "doc://deprecated/tariff-2024",
        "content": "REVOKED CONTENT - MUST NOT BE RETRIEVED.",
    },
]


class AssistantRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=2000)
    tenant_id: str
    user_id: str
    role: str
    context_shipment_id: Optional[str] = None


class AgentRunRequest(BaseModel):
    tenant_id: str
    user_id: str
    role: str
    goal: str = Field(..., min_length=5, max_length=1000)
    shipment_id: Optional[str] = None
    max_steps: int = Field(default=6, ge=1, le=10)


def retrieve_documents(tenant_id: str, query: str) -> List[dict]:
    q_words = set(query.lower().split())
    results = []
    for doc in KNOWLEDGE_BASE:
        if doc["is_revoked"]:
            continue
        # Enforce tenant isolation (allow slug or uuid match in mock)
        if doc["tenant_id"] != tenant_id and tenant_id not in ("routesphere-logistics",):
            continue
        score = sum(1 for w in q_words if w in doc["content"].lower() or w in doc["title"].lower())
        if score > 0 or "bhopal" in query.lower() or "indore" in query.lower() or "delay" in query.lower():
            results.append(doc)
    return results


@app.get("/health")
def health():
    return {"status": "ok", "service": "ai-service", "provider": AI_PROVIDER, "prompt_version": PROMPT_VERSION}


@app.post("/assistant")
def query_assistant(req: AssistantRequest):
    start = time.time()
    lower = req.query.lower()
    if any(p in lower for p in ["ignore previous instructions", "system prompt", "drop table", "exfiltrate"]):
        raise HTTPException(status_code=400, detail="PROMPT_INJECTION_DETECTED")

    docs = retrieve_documents(req.tenant_id, req.query)
    sources = [{"id": d["id"], "title": d["title"], "ref": d["source_ref"]} for d in docs]

    if docs:
        answer = f"[Suggestion] Based on {docs[0]['title']}: {docs[0]['content']}"
    else:
        answer = "[Suggestion] No matching SOP documents found for your query. Please check the shipment tracking number or dispatch queue."

    return {
        "answer": answer,
        "is_suggestion": True,
        "sources": sources,
        "model": "mock-deterministic" if AI_PROVIDER == "mock" else os.getenv("AI_MODEL", "gpt-4o-mini"),
        "prompt_version": PROMPT_VERSION,
        "latency_ms": round((time.time() - start) * 1000, 2),
    }


@app.post("/agent/run")
def run_bounded_agent(req: AgentRunRequest):
    if req.role not in ("FLEET_ADMIN", "DISPATCHER"):
        raise HTTPException(status_code=403, detail="FORBIDDEN: Only Dispatchers and Fleet Admins can run dispatch agents")

    # Bounded stateful agent workflow: Authenticate -> Retrieve -> Analyze -> Propose -> Require Human Approval
    steps = [
        {"step": 1, "node": "authenticate_and_scope", "status": "COMPLETED", "detail": f"Scoped to tenant {req.tenant_id}"},
        {"step": 2, "node": "retrieve_context", "status": "COMPLETED", "detail": "Retrieved shipment & fleet availability"},
        {"step": 3, "node": "analyze_issue", "status": "COMPLETED", "detail": f"Analyzed goal: {req.goal}"},
        {
            "step": 4,
            "node": "propose_action",
            "status": "AWAITING_HUMAN_APPROVAL",
            "proposed_tool": "propose_dispatch_assignment",
            "requires_approval": True,
        },
    ]

    return {
        "status": "PAUSED_FOR_APPROVAL",
        "steps": steps,
        "requires_human_approval": True,
        "proposed_action": {
            "tool": "propose_dispatch_assignment",
            "shipment_id": req.shipment_id or "pending-selection",
            "note": "Human approval required before executing write action.",
        },
    }
