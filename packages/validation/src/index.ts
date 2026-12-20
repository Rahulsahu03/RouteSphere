import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(2).max(100),
  phone: z.string().optional(),
  role: z.enum(['FLEET_ADMIN', 'DISPATCHER', 'DRIVER', 'WAREHOUSE_OPERATOR', 'CUSTOMER']).default('CUSTOMER'),
  tenantSlug: z.string().default('routesphere-logistics'),
});

export const createShipmentSchema = z.object({
  customerId: z.string().uuid(),
  warehouseId: z.string().uuid().optional(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
  pickupAddress: z.string().min(5),
  pickupCity: z.string().min(2),
  pickupLat: z.number().min(-90).max(90),
  pickupLng: z.number().min(-180).max(180),
  deliveryAddress: z.string().min(5),
  deliveryCity: z.string().min(2),
  deliveryLat: z.number().min(-90).max(90),
  deliveryLng: z.number().min(-180).max(180),
  weightKg: z.number().positive(),
  packageCount: z.number().int().positive().default(1),
  deliveryWindowStart: z.string().datetime().optional(),
  deliveryWindowEnd: z.string().datetime().optional(),
  notes: z.string().max(1000).optional(),
});

export const updateShipmentStatusSchema = z.object({
  status: z.enum([
    'CREATED',
    'AWAITING_PICKUP',
    'AT_WAREHOUSE',
    'READY_FOR_DISPATCH',
    'ASSIGNED',
    'IN_TRANSIT',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'DELAYED',
    'FAILED',
    'CANCELLED',
  ]),
  reason: z.string().max(500).optional(),
});

export const assignShipmentSchema = z.object({
  driverId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

export const gpsEventSchema = z.object({
  eventId: z.string().min(4).max(128),
  vehicleId: z.string().uuid(),
  shipmentId: z.string().uuid().optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  speedKmh: z.number().min(0).max(250).default(0),
  heading: z.number().min(0).max(360).default(0),
  occurredAt: z.string().datetime(),
});

export const deliveryProofSchema = z.object({
  receiverName: z.string().min(2).max(100),
  signatureData: z.string().optional(),
  photoUrl: z.string().url().optional(),
  remarks: z.string().max(500).optional(),
  isFailed: z.boolean().default(false),
  failureReason: z.string().max(500).optional(),
});

export const aiAssistantSchema = z.object({
  query: z.string().min(2).max(2000),
  conversationId: z.string().optional(),
  contextShipmentId: z.string().uuid().optional(),
});
