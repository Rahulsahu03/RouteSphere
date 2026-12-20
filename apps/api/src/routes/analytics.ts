import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, requireRoles } from '../middleware/auth';

const router = Router();

// Health & Readiness (public)
router.get('/health', (_req, res) => {
  res.json({ success: true, status: 'ok', service: 'routesphere-api', timestamp: new Date().toISOString() });
});

router.get('/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ success: true, status: 'ready', database: 'connected' });
  } catch {
    res.status(503).json({ success: false, status: 'not_ready', database: 'disconnected' });
  }
});

// Analytics KPIs
router.get('/analytics', authenticate, async (req, res, next) => {
  try {
    const tenantId = req.user!.tenantId;
    const [
      totalShipments,
      activeShipments,
      deliveredShipments,
      delayedShipments,
      availableVehicles,
      vehiclesInTransit,
      activeDrivers,
      pendingDispatches,
    ] = await Promise.all([
      prisma.shipment.count({ where: { tenantId } }),
      prisma.shipment.count({ where: { tenantId, status: { in: ['ASSIGNED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'] } } }),
      prisma.shipment.count({ where: { tenantId, status: 'DELIVERED' } }),
      prisma.shipment.count({ where: { tenantId, status: 'DELAYED' } }),
      prisma.vehicle.count({ where: { tenantId, status: 'AVAILABLE' } }),
      prisma.vehicle.count({ where: { tenantId, status: 'IN_TRANSIT' } }),
      prisma.driver.count({ where: { tenantId, status: { in: ['AVAILABLE', 'ON_DUTY'] } } }),
      prisma.shipment.count({ where: { tenantId, status: { in: ['CREATED', 'READY_FOR_DISPATCH'] } } }),
    ]);

    const onTimeRate = totalShipments > 0 ? Math.round(((totalShipments - delayedShipments) / totalShipments) * 100) : 100;

    res.json({
      success: true,
      data: {
        totalShipments,
        activeShipments,
        deliveredShipments,
        delayedShipments,
        availableVehicles,
        vehiclesInTransit,
        activeDrivers,
        pendingDispatches,
        onTimeDeliveryPct: onTimeRate,
        fleetUtilizationPct:
          availableVehicles + vehiclesInTransit > 0
            ? Math.round((vehiclesInTransit / (availableVehicles + vehiclesInTransit)) * 100)
            : 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Notifications
router.get('/notifications', authenticate, async (req, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { tenantId: req.user!.tenantId, OR: [{ userId: req.user!.userId }, { userId: null }] },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    res.json({ success: true, data: notifications });
  } catch (err) {
    next(err);
  }
});

// Audit Logs
router.get('/audit-logs', authenticate, requireRoles('FLEET_ADMIN'), async (req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      where: { tenantId: req.user!.tenantId },
      include: { user: { select: { id: true, email: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
});

export default router;
