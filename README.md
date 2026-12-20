# RouteSphere — Fleet, Shipment, Dispatch & Real-Time Delivery Tracking Platform

## Architecture
- **Frontend (`apps/web`)**: Next.js App Router, TypeScript, Tailwind CSS, TanStack Query, Recharts, Lucide Icons.
- **Core API (`apps/api`)**: Node.js, Express.js, TypeScript, Prisma ORM, JWT + Refresh Token Rotation, RBAC, Swagger UI (`/api/docs`).
- **Worker (`apps/worker`)**: BullMQ + Redis background job processor for notifications and async tasks.
- **Python Services**:
  - `services/route-optimizer` (FastAPI): Nearest-neighbor + 2-opt heuristic route optimization with capacity constraints.
  - `services/tracking-service` (FastAPI): GPS ingestion, duplicate/out-of-order protection, ETA calculation.
  - `services/ai-service` (FastAPI): Grounded AI assistant, tenant-scoped retrieval, prompt injection defense, bounded agent with human approval.
  - `services/mcp-tools` (FastAPI): MCP-compatible tool server (`get_shipment_status`, `get_vehicle_location`, `calculate_route`, `propose_dispatch_assignment`).
- **Database**: PostgreSQL 16 + `pgvector` (`prisma/schema.prisma`).

## Quick Start
1. Copy `.env.example` to `.env`.
2. Start infrastructure: `docker compose up -d postgres redis`
3. Generate Prisma client & run migrations: `npm run prisma:generate && npm run prisma:migrate`
4. Seed synthetic data: `npm run prisma:seed`
5. Run services: `npm run dev:api`, `npm run dev:web`, `npm run dev:worker`

## Demo Credentials (Development Only)
Password for all demo accounts: `RouteSphere@123`
- **Fleet Admin**: `admin@routesphere.io`
- **Dispatcher**: `dispatcher@routesphere.io`
- **Driver**: `driver@routesphere.io`
- **Warehouse Operator**: `warehouse@routesphere.io`
- **Customer**: `customer@routesphere.io`
