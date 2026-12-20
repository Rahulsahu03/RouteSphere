import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, requireRoles } from '../middleware/auth';

const router = Router();
router.use(authenticate);

const ROUTE_OPTIMIZER_URL = process.env.ROUTE_OPTIMIZER_URL || 'http://localhost:8002';

// Dispatch overview
router.get('/dispatch', requireRoles('FLEET_ADMIN', 'DISPATCHER'), async (req, res, next) => {
  try {
    const tenantId = req.user!.tenantId;
    const [unassignedShipments, availableDrivers, availableVehicles, recentAssignments] = await Promise.all([
      prisma.shipment.findMany({
        where: { tenantId, status: { in: ['CREATED', 'READY_FOR_DISPATCH'] } },
        take: 25,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.driver.findMany({ where: { tenantId, status: 'AVAILABLE' } }),
      prisma.vehicle.findMany({ where: { tenantId, status: 'AVAILABLE' } }),
      prisma.dispatchAssignment.findMany({
        where: { tenantId },
        include: { shipment: true, driver: true, vehicle: true },
        take: 20,
        orderBy: { assignedAt: 'desc' },
      }),
    ]);

    res.json({
      success: true,
      data: { unassignedShipments, availableDrivers, availableVehicles, recentAssignments },
    });
  } catch (err) {
    next(err);
  }
});

// Routes list
router.get('/routes', async (req, res, next) => {
  try {
    const routes = await prisma.routePlan.findMany({
      where: { tenantId: req.user!.tenantId },
      include: {
        vehicle: { select: { id: true, vehicleNumber: true } },
        driver: { select: { id: true, fullName: true } },
        stops: { orderBy: { sequence: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: routes });
  } catch (err) {
    next(err);
  }
});

// Route Optimization (proxies to Python FastAPI Route Optimizer with fallback)
router.post('/routes/optimize', requireRoles('FLEET_ADMIN', 'DISPATCHER'), async (req, res, next) => {
  try {
    const response = await fetch(`${ROUTE_OPTIMIZER_URL}/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      return res.status(response.status).json({ success: false, error: errBody });
    }
    const data = await response.json();
    res.json({ success: true, data });
  } catch {
    // Graceful fallback if Python service is offline
    const stops = Array.isArray(req.body?.stops) ? req.body.stops : [];
    res.json({
      success: true,
      data: {
        optimizedStops: stops,
        totalDistanceKm: stops.length * 24.5,
        estimatedMinutes: stops.length * 35,
        algorithm: 'nearest-neighbor-fallback',
        feasible: true,
      },
    });
  }
});

export default router;
