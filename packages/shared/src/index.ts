export type Role =
  | 'FLEET_ADMIN'
  | 'DISPATCHER'
  | 'DRIVER'
  | 'WAREHOUSE_OPERATOR'
  | 'CUSTOMER';

export type ShipmentStatus =
  | 'CREATED'
  | 'AWAITING_PICKUP'
  | 'AT_WAREHOUSE'
  | 'READY_FOR_DISPATCH'
  | 'ASSIGNED'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELAYED'
  | 'FAILED'
  | 'CANCELLED';

export const ALLOWED_SHIPMENT_TRANSITIONS: Record<ShipmentStatus, ShipmentStatus[]> = {
  CREATED: ['AWAITING_PICKUP', 'AT_WAREHOUSE', 'READY_FOR_DISPATCH', 'CANCELLED'],
  AWAITING_PICKUP: ['AT_WAREHOUSE', 'IN_TRANSIT', 'CANCELLED', 'DELAYED'],
  AT_WAREHOUSE: ['READY_FOR_DISPATCH', 'CANCELLED', 'DELAYED'],
  READY_FOR_DISPATCH: ['ASSIGNED', 'CANCELLED', 'DELAYED'],
  ASSIGNED: ['IN_TRANSIT', 'READY_FOR_DISPATCH', 'CANCELLED', 'DELAYED'],
  IN_TRANSIT: ['OUT_FOR_DELIVERY', 'AT_WAREHOUSE', 'DELAYED', 'FAILED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELAYED', 'FAILED'],
  DELAYED: ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'READY_FOR_DISPATCH', 'FAILED', 'CANCELLED'],
  FAILED: ['READY_FOR_DISPATCH', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

export function isValidShipmentTransition(from: ShipmentStatus, to: ShipmentStatus): boolean {
  return ALLOWED_SHIPMENT_TRANSITIONS[from]?.includes(to) ?? false;
}

export class AppError extends Error {
  public statusCode: number;
  public code: string;
  public details?: unknown;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    requestId?: string;
    page?: number;
    limit?: number;
    total?: number;
  };
}
