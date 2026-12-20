import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, requireRoles } from '../middleware/auth';
import { AppError } from '@routesphere/shared';

const router = Router();
router.use(authenticate);

// Vehicles
router.get('/vehicles', async (req, res, next) => {
  try {
    const vehicles = await prisma.vehicle.findMany({
      where: { tenantId: req.user!.tenantId },
      include: {
        assignedDriver: { select: { id: true, fullName: true, phone: true } },
        latestPosition: true,
      },
      orderBy: { vehicleNumber: 'asc' },
    });
    res.json({ success: true, data: vehicles });
  } catch (err) {
    next(err);
  }
});

router.post('/vehicles', requireRoles('FLEET_ADMIN'), async (req, res, next) => {
  try {
    const { vehicleNumber, vehicleType, loadCapacityKg, fuelType, odometerKm, insuranceExpiry } = req.body;
    const vehicle = await prisma.vehicle.create({
      data: {
        tenantId: req.user!.tenantId,
        vehicleNumber,
        vehicleType,
        loadCapacityKg: Number(loadCapacityKg),
        fuelType: fuelType || 'Diesel',
        odometerKm: Number(odometerKm || 0),
        insuranceExpiry: new Date(insuranceExpiry || '2027-12-31'),
      },
    });
    res.status(201).json({ success: true, data: vehicle });
  } catch (err) {
    next(err);
  }
});

// Drivers
router.get('/drivers', async (req, res, next) => {
  try {
    const drivers = await prisma.driver.findMany({
      where: { tenantId: req.user!.tenantId },
      include: { vehicles: { select: { id: true, vehicleNumber: true, status: true } } },
      orderBy: { fullName: 'asc' },
    });
    res.json({ success: true, data: drivers });
  } catch (err) {
    next(err);
  }
});

router.post('/drivers', requireRoles('FLEET_ADMIN'), async (req, res, next) => {
  try {
    const { fullName, phone, licenseNumber, licenseExpiry } = req.body;
    const driver = await prisma.driver.create({
      data: {
        tenantId: req.user!.tenantId,
        fullName,
        phone,
        licenseNumber,
        licenseExpiry: new Date(licenseExpiry || '2028-12-31'),
      },
    });
    res.status(201).json({ success: true, data: driver });
  } catch (err) {
    next(err);
  }
});

// Warehouses
router.get('/warehouses', async (req, res, next) => {
  try {
    const warehouses = await prisma.warehouse.findMany({
      where: { tenantId: req.user!.tenantId },
      include: { _count: { select: { shipments: true } } },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: warehouses });
  } catch (err) {
    next(err);
  }
});

// Maintenance
router.get('/maintenance', async (req, res, next) => {
  try {
    const records = await prisma.maintenanceRecord.findMany({
      where: { tenantId: req.user!.tenantId },
      include: { vehicle: { select: { id: true, vehicleNumber: true, vehicleType: true } } },
      orderBy: { scheduledAt: 'desc' },
    });
    res.json({ success: true, data: records });
  } catch (err) {
    next(err);
  }
});

router.post('/maintenance', requireRoles('FLEET_ADMIN', 'DISPATCHER'), async (req, res, next) => {
  try {
    const { vehicleId, serviceType, description, cost, scheduledAt } = req.body;
    const vehicle = await prisma.vehicle.findFirst({ where: { id: vehicleId, tenantId: req.user!.tenantId } });
    if (!vehicle) throw new AppError(404, 'VEHICLE_NOT_FOUND', 'Vehicle not found');

    const record = await prisma.maintenanceRecord.create({
      data: {
        tenantId: req.user!.tenantId,
        vehicleId,
        serviceType,
        description: description || serviceType,
        cost: Number(cost || 0),
        scheduledAt: new Date(scheduledAt || Date.now()),
      },
    });
    res.status(201).json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
});

export default router;
