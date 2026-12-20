import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, requireRoles } from '../middleware/auth';
import {
  createShipmentSchema,
  updateShipmentStatusSchema,
  assignShipmentSchema,
  deliveryProofSchema,
} from '@routesphere/validation';
import { AppError, isValidShipmentTransition, ShipmentStatus } from '@routesphere/shared';

const router = Router();
router.use(authenticate);

// List shipments with pagination, filtering, and role-based scoping
router.get('/', async (req, res, next) => {
  try {
    const { tenantId, role, userId } = req.user!;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const status = req.query.status as string | undefined;
    const search = req.query.search as string | undefined;

    const where: Record<string, unknown> = { tenantId };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { trackingNumber: { contains: search, mode: 'insensitive' } },
        { pickupCity: { contains: search, mode: 'insensitive' } },
        { deliveryCity: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (role === 'CUSTOMER') {
      const customer = await prisma.customer.findUnique({ where: { userId } });
      if (!customer) return res.json({ success: true, data: [], meta: { page, limit, total: 0 } });
      where.customerId = customer.id;
    } else if (role === 'DRIVER') {
      const driver = await prisma.driver.findUnique({ where: { userId } });
      if (!driver) return res.json({ success: true, data: [], meta: { page, limit, total: 0 } });
      where.assignments = { some: { driverId: driver.id, status: 'ACTIVE' } };
    }

    const [items, total] = await Promise.all([
      prisma.shipment.findMany({
        where,
        include: {
          customer: { select: { id: true, name: true, company: true } },
          warehouse: { select: { id: true, name: true, code: true } },
          assignments: {
            where: { status: 'ACTIVE' },
            include: {
              driver: { select: { id: true, fullName: true, phone: true } },
              vehicle: { select: { id: true, vehicleNumber: true, vehicleType: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.shipment.count({ where }),
    ]);

    res.json({ success: true, data: items, meta: { page, limit, total } });
  } catch (err) {
    next(err);
  }
});

// Get shipment by ID or trackingNumber
router.get('/:id', async (req, res, next) => {
  try {
    const { tenantId, role, userId } = req.user!;
    const idOrTrk = req.params.id;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrTrk);

    const shipment = await prisma.shipment.findFirst({
      where: isUuid ? { id: idOrTrk, tenantId } : { trackingNumber: idOrTrk, tenantId },
      include: {
        customer: true,
        warehouse: true,
        statusHistory: { orderBy: { createdAt: 'desc' } },
        assignments: { include: { driver: true, vehicle: true } },
        deliveryProof: true,
      },
    });

    if (!shipment) {
      throw new AppError(404, 'SHIPMENT_NOT_FOUND', 'Shipment not found');
    }

    if (role === 'CUSTOMER') {
      const customer = await prisma.customer.findUnique({ where: { userId } });
      if (!customer || shipment.customerId !== customer.id) {
        throw new AppError(403, 'FORBIDDEN', 'You can only view your own shipments');
      }
    }

    res.json({ success: true, data: shipment });
  } catch (err) {
    next(err);
  }
});

// Create shipment
router.post('/', requireRoles('FLEET_ADMIN', 'DISPATCHER', 'CUSTOMER'), async (req, res, next) => {
  try {
    const { tenantId, userId } = req.user!;
    const body = createShipmentSchema.parse(req.body);
    const trackingNumber = `RS-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    const shipment = await prisma.$transaction(async (tx) => {
      const created = await tx.shipment.create({
        data: {
          tenantId,
          customerId: body.customerId,
          warehouseId: body.warehouseId,
          trackingNumber,
          priority: body.priority,
          pickupAddress: body.pickupAddress,
          pickupCity: body.pickupCity,
          pickupLat: body.pickupLat,
          pickupLng: body.pickupLng,
          deliveryAddress: body.deliveryAddress,
          deliveryCity: body.deliveryCity,
          deliveryLat: body.deliveryLat,
          deliveryLng: body.deliveryLng,
          weightKg: body.weightKg,
          packageCount: body.packageCount,
          deliveryWindowStart: body.deliveryWindowStart ? new Date(body.deliveryWindowStart) : undefined,
          deliveryWindowEnd: body.deliveryWindowEnd ? new Date(body.deliveryWindowEnd) : undefined,
          notes: body.notes,
        },
      });

      await tx.shipmentStatusHistory.create({
        data: {
          shipmentId: created.id,
          toStatus: 'CREATED',
          changedById: userId,
          reason: 'Shipment created',
        },
      });

      return created;
    });

    res.status(201).json({ success: true, data: shipment });
  } catch (err) {
    next(err);
  }
});

// Transition shipment status
router.patch('/:id/status', requireRoles('FLEET_ADMIN', 'DISPATCHER', 'DRIVER', 'WAREHOUSE_OPERATOR'), async (req, res, next) => {
  try {
    const { tenantId, userId } = req.user!;
    const body = updateShipmentStatusSchema.parse(req.body);

    const updated = await prisma.$transaction(async (tx) => {
      const shipment = await tx.shipment.findFirst({ where: { id: String(req.params.id), tenantId } });
      if (!shipment) throw new AppError(404, 'SHIPMENT_NOT_FOUND', 'Shipment not found');

      if (!isValidShipmentTransition(shipment.status as ShipmentStatus, body.status as ShipmentStatus)) {
        throw new AppError(
          400,
          'INVALID_STATE_TRANSITION',
          `Cannot transition shipment from ${shipment.status} to ${body.status}`
        );
      }

      const resShipment = await tx.shipment.update({
        where: { id: shipment.id },
        data: {
          status: body.status,
          deliveredAt: body.status === 'DELIVERED' ? new Date() : shipment.deliveredAt,
          version: { increment: 1 },
        },
      });

      await tx.shipmentStatusHistory.create({
        data: {
          shipmentId: shipment.id,
          fromStatus: shipment.status,
          toStatus: body.status,
          changedById: userId,
          reason: body.reason,
        },
      });

      return resShipment;
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

// Assign driver and vehicle (with idempotency & capacity check)
router.post('/:id/assign', requireRoles('FLEET_ADMIN', 'DISPATCHER'), async (req, res, next) => {
  try {
    const { tenantId, userId } = req.user!;
    const body = assignShipmentSchema.parse(req.body);

    if (body.idempotencyKey) {
      const existing = await prisma.dispatchAssignment.findUnique({
        where: { idempotencyKey: body.idempotencyKey },
      });
      if (existing) {
        return res.json({ success: true, data: existing });
      }
    }

    const assignment = await prisma.$transaction(async (tx) => {
      const shipment = await tx.shipment.findFirst({ where: { id: String(req.params.id), tenantId } });
      if (!shipment) throw new AppError(404, 'SHIPMENT_NOT_FOUND', 'Shipment not found');

      const driver = await tx.driver.findFirst({ where: { id: body.driverId, tenantId } });
      if (!driver) throw new AppError(404, 'DRIVER_NOT_FOUND', 'Driver not found');

      const vehicle = await tx.vehicle.findFirst({ where: { id: body.vehicleId, tenantId } });
      if (!vehicle) throw new AppError(404, 'VEHICLE_NOT_FOUND', 'Vehicle not found');

      if (vehicle.loadCapacityKg < shipment.weightKg) {
        throw new AppError(400, 'CAPACITY_EXCEEDED', 'Vehicle load capacity is less than shipment weight');
      }

      const created = await tx.dispatchAssignment.create({
        data: {
          tenantId,
          shipmentId: shipment.id,
          driverId: driver.id,
          vehicleId: vehicle.id,
          idempotencyKey: body.idempotencyKey,
        },
      });

      await tx.shipment.update({
        where: { id: shipment.id },
        data: { status: 'ASSIGNED', version: { increment: 1 } },
      });

      await tx.shipmentStatusHistory.create({
        data: {
          shipmentId: shipment.id,
          fromStatus: shipment.status,
          toStatus: 'ASSIGNED',
          changedById: userId,
          reason: `Assigned to driver ${driver.fullName} and vehicle ${vehicle.vehicleNumber}`,
        },
      });

      return created;
    });

    res.status(201).json({ success: true, data: assignment });
  } catch (err) {
    next(err);
  }
});

// Upload Proof of Delivery
router.post('/:id/proof', requireRoles('FLEET_ADMIN', 'DISPATCHER', 'DRIVER'), async (req, res, next) => {
  try {
    const { tenantId, userId } = req.user!;
    const body = deliveryProofSchema.parse(req.body);

    const proof = await prisma.$transaction(async (tx) => {
      const shipment = await tx.shipment.findFirst({ where: { id: String(req.params.id), tenantId } });
      if (!shipment) throw new AppError(404, 'SHIPMENT_NOT_FOUND', 'Shipment not found');

      const createdProof = await tx.deliveryProof.upsert({
        where: { shipmentId: shipment.id },
        update: {
          receiverName: body.receiverName,
          signatureData: body.signatureData,
          photoUrl: body.photoUrl,
          remarks: body.remarks,
          isFailed: body.isFailed,
          failureReason: body.failureReason,
        },
        create: {
          tenantId,
          shipmentId: shipment.id,
          receiverName: body.receiverName,
          signatureData: body.signatureData,
          photoUrl: body.photoUrl,
          remarks: body.remarks,
          isFailed: body.isFailed,
          failureReason: body.failureReason,
        },
      });

      const nextStatus = body.isFailed ? 'FAILED' : 'DELIVERED';
      await tx.shipment.update({
        where: { id: shipment.id },
        data: { status: nextStatus, deliveredAt: body.isFailed ? null : new Date() },
      });

      await tx.shipmentStatusHistory.create({
        data: {
          shipmentId: shipment.id,
          fromStatus: shipment.status,
          toStatus: nextStatus,
          changedById: userId,
          reason: body.isFailed ? `Delivery failed: ${body.failureReason}` : `Delivered to ${body.receiverName}`,
        },
      });

      return createdProof;
    });

    res.status(201).json({ success: true, data: proof });
  } catch (err) {
    next(err);
  }
});

export default router;
