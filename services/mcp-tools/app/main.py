from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="RouteSphere MCP Tools Server", version="1.0.0")

TOOL_REGISTRY = [
    {
        "name": "get_shipment_status",
        "mode": "READ",
        "description": "Retrieve current status and ETA of an authorized shipment",
        "allowed_roles": ["FLEET_ADMIN", "DISPATCHER", "DRIVER", "WAREHOUSE_OPERATOR", "CUSTOMER"],
    },
    {
        "name": "get_vehicle_location",
        "mode": "READ",
        "description": "Retrieve latest valid GPS position for a vehicle",
        "allowed_roles": ["FLEET_ADMIN", "DISPATCHER", "DRIVER"],
    },
    {
        "name": "calculate_route",
        "mode": "READ",
        "description": "Calculate distance and travel time between stops",
        "allowed_roles": ["FLEET_ADMIN", "DISPATCHER"],
    },
    {
        "name": "propose_dispatch_assignment",
        "mode": "WRITE_REQUIRES_APPROVAL",
        "description": "Propose assigning a driver and vehicle to a shipment (requires human approval)",
        "allowed_roles": ["FLEET_ADMIN", "DISPATCHER"],
    },
]


class ToolCallRequest(BaseModel):
    tool_name: str
    role: str
    tenant_id: str
    arguments: dict = Field(default_factory=dict)
    human_approved: bool = False


@app.get("/health")
def health():
    return {"status": "ok", "service": "mcp-tools"}


@app.get("/tools")
def list_tools():
    return {"tools": TOOL_REGISTRY}


@app.post("/tools/call")
def call_tool(req: ToolCallRequest):
    tool = next((t for t in TOOL_REGISTRY if t["name"] == req.tool_name), None)
    if not tool:
        raise HTTPException(status_code=404, detail="TOOL_NOT_ALLOWLISTED")

    if req.role not in tool["allowed_roles"]:
        raise HTTPException(status_code=403, detail=f"Role {req.role} not authorized for {req.tool_name}")

    if tool["mode"] == "WRITE_REQUIRES_APPROVAL" and not req.human_approved:
        return {
            "status": "APPROVAL_REQUIRED",
            "tool": req.tool_name,
            "message": "Write tool execution blocked until explicit human approval is recorded.",
        }

    return {
        "status": "EXECUTED",
        "tool": req.tool_name,
        "tenant_id": req.tenant_id,
        "result": {"ok": True, "arguments": req.arguments},
    }
