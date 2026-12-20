import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, requireRoles } from '../middleware/auth';
import { gpsEventSchema } from '@routesphere/validation';
import { AppError } from '@routesphere/shared';

const router = Router();
router.use(authenticate);

// Ingest GPS event with duplicate detection, out-of-order protection, and latest position projection
router.post('/events', requireRoles('FLEET_ADMIN', 'DISPATCHER', 'DRIVER'), async (req, res, next) => {
  try {
    const tenantId = req.user!.tenantId;
    const body = gpsEventSchema.parse(req.body);
    const occurredAt = new Date(body.occurredAt);

    // Reject future timestamps (> 5 mins ahead)
    if (occurredAt.getTime() > Date.now() + 5 * 60 * 1000) {
      throw new AppError(400, 'FUTURE_TIMESTAMP', 'GPS event timestamp cannot be in the future');
    }

    // Check duplicate eventId
    const existing = await prisma.gPSEvent.findUnique({ where: { eventId: body.eventId } });
    if (existing) {
      return res.json({ success: true, data: { status: 'DUPLICATE_IGNORED', event: existing } });
    }

    const vehicle = await prisma.vehicle.findFirst({ where: { id: body.vehicleId, tenantId } });
    if (!vehicle) throw new AppError(404, 'VEHICLE_NOT_FOUND', 'Vehicle not found in tenant');

    const result = await prisma.$transaction(async (tx) => {
      const created = await tx.gPSEvent.create({
        data: {
          tenantId,
          vehicleId: body.vehicleId,
          shipmentId: body.shipmentId,
          eventId: body.eventId,
          latitude: body.latitude,
          longitude: body.longitude,
          speedKmh: body.speedKmh,
          heading: body.heading,
          occurredAt,
          isAccepted: true,
        },
      });

      const currentLatest = await tx.vehicleLatestPosition.findUnique({ where: { vehicleId: body.vehicleId } });

      // Out-of-order protection: only update latest position if occurredAt >= currentLatest.occurredAt
      if (!currentLatest || occurredAt >= currentLatest.occurredAt) {
        await tx.vehicleLatestPosition.upsert({
          where: { vehicleId: body.vehicleId },
          update: {
            latitude: body.latitude,
            longitude: body.longitude,
            speedKmh: body.speedKmh,
            heading: body.heading,
            lastEventId: body.eventId,
            occurredAt,
          },
          create: {
            tenantId,
            vehicleId: body.vehicleId,
            latitude: body.latitude,
            longitude: body.longitude,
            speedKmh: body.speedKmh,
            heading: body.heading,
            lastEventId: body.eventId,
            occurredAt,
          },
        });
      }

      return created;
    });

    res.status(201).json({ success: true, data: { status: 'ACCEPTED', event: result } });
  } catch (err) {
    next(err);
  }
});

// Latest vehicle positions (protected from CUSTOMER role)
router.get('/latest', requireRoles('FLEET_ADMIN', 'DISPATCHER', 'DRIVER', 'WAREHOUSE_OPERATOR'), async (req, res, next) => {
  try {
    const positions = await prisma.vehicleLatestPosition.findMany({
      where: { tenantId: req.user!.tenantId },
      include: { vehicle: { select: { id: true, vehicleNumber: true, vehicleType: true, status: true } } },
    });
    res.json({ success: true, data: positions });
  } catch (err) {
    next(err);
  }
});

export default router;
