import { PrismaClient, Role, ShipmentStatus, Priority, VehicleStatus, DriverStatus } from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  // Using scrypt with salt for deterministic seed; API uses bcryptjs
  const salt = 'routesphere_seed_salt_2026';
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

const CITIES = [
  { name: 'Bhopal', lat: 23.2599, lng: 77.4126 },
  { name: 'Indore', lat: 22.7196, lng: 75.8577 },
  { name: 'Ujjain', lat: 23.1765, lng: 75.7885 },
  { name: 'Dewas', lat: 22.9676, lng: 76.0534 },
  { name: 'Sehore', lat: 23.2032, lng: 77.0844 },
];

async function main() {
  console.log('Seeding RouteSphere database...');

  // 1. Tenants
  const tenant1 = await prisma.tenant.upsert({
    where: { slug: 'routesphere-logistics' },
    update: {},
    create: { name: 'RouteSphere Logistics', slug: 'routesphere-logistics' },
  });

  const tenant2 = await prisma.tenant.upsert({
    where: { slug: 'metro-freight' },
    update: {},
    create: { name: 'Metro Freight Services', slug: 'metro-freight' },
  });

  // 2. Demo Users (5 roles for Tenant 1 + 1 admin for Tenant 2)
  const demoUsers = [
    { email: 'admin@routesphere.io', fullName: 'Aarav Sharma', role: Role.FLEET_ADMIN, tenantId: tenant1.id },
    { email: 'dispatcher@routesphere.io', fullName: 'Priya Verma', role: Role.DISPATCHER, tenantId: tenant1.id },
    { email: 'driver@routesphere.io', fullName: 'Vikram Patel', role: Role.DRIVER, tenantId: tenant1.id },
    { email: 'warehouse@routesphere.io', fullName: 'Neha Joshi', role: Role.WAREHOUSE_OPERATOR, tenantId: tenant1.id },
    { email: 'customer@routesphere.io', fullName: 'Rohan Mehta', role: Role.CUSTOMER, tenantId: tenant1.id },
    { email: 'admin@metrofreight.io', fullName: 'Karan Malhotra', role: Role.FLEET_ADMIN, tenantId: tenant2.id },
  ];

  const passwordHash = hashPassword('RouteSphere@123');
  const createdUsers: Record<string, string> = {};

  for (const u of demoUsers) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        fullName: u.fullName,
        passwordHash,
        phone: '+91-9826000000',
      },
    });
    createdUsers[u.email] = user.id;

    await prisma.membership.upsert({
      where: { userId_tenantId: { userId: user.id, tenantId: u.tenantId } },
      update: { role: u.role },
      create: { userId: user.id, tenantId: u.tenantId, role: u.role },
    });
  }

  // 3. Warehouses (4)
  const warehouses = [];
  for (let i = 0; i < 4; i++) {
    const city = CITIES[i];
    const wh = await prisma.warehouse.upsert({
      where: { tenantId_code: { tenantId: tenant1.id, code: `WH-${city.name.toUpperCase().slice(0, 3)}-0${i + 1}` } },
      update: {},
      create: {
        tenantId: tenant1.id,
        name: `${city.name} Central Hub`,
        code: `WH-${city.name.toUpperCase().slice(0, 3)}-0${i + 1}`,
        address: `Plot ${10 + i}, Industrial Area, ${city.name}, MP`,
        city: city.name,
        latitude: city.lat,
        longitude: city.lng,
        capacityUnits: 1000 + i * 250,
        usedUnits: 320 + i * 80,
      },
    });
    warehouses.push(wh);
  }

  // 4. Drivers (15)
  const drivers = [];
  for (let i = 1; i <= 15; i++) {
    const isDemoDriver = i === 1;
    const driver = await prisma.driver.upsert({
      where: { tenantId_licenseNumber: { tenantId: tenant1.id, licenseNumber: `MP04-2026-${1000 + i}` } },
      update: {},
      create: {
        tenantId: tenant1.id,
        userId: isDemoDriver ? createdUsers['driver@routesphere.io'] : undefined,
        fullName: isDemoDriver ? 'Vikram Patel' : `Driver ${i} (${CITIES[i % CITIES.length].name})`,
        phone: `+91-982610${1000 + i}`,
        licenseNumber: `MP04-2026-${1000 + i}`,
        licenseExpiry: new Date('2028-12-31'),
        status: i <= 10 ? DriverStatus.AVAILABLE : DriverStatus.ON_DUTY,
        rating: 4.5 + (i % 5) * 0.1,
      },
    });
    drivers.push(driver);
  }

  // 5. Vehicles (20)
  const vehicles = [];
  const vehicleTypes = ['Light Van', 'Box Truck', 'Heavy Truck', 'Refrigerated Van'];
  for (let i = 1; i <= 20; i++) {
    const city = CITIES[i % CITIES.length];
    const vehicle = await prisma.vehicle.upsert({
      where: { tenantId_vehicleNumber: { tenantId: tenant1.id, vehicleNumber: `MP-04-RS-${2000 + i}` } },
      update: {},
      create: {
        tenantId: tenant1.id,
        assignedDriverId: i <= 15 ? drivers[i - 1].id : undefined,
        vehicleNumber: `MP-04-RS-${2000 + i}`,
        vehicleType: vehicleTypes[i % vehicleTypes.length],
        loadCapacityKg: 1500 + (i % 4) * 1000,
        fuelType: i % 3 === 0 ? 'Electric' : 'Diesel',
        odometerKm: 12000 + i * 1450,
        insuranceExpiry: new Date('2027-06-30'),
        status: i <= 12 ? VehicleStatus.AVAILABLE : i <= 18 ? VehicleStatus.IN_TRANSIT : VehicleStatus.MAINTENANCE,
      },
    });
    vehicles.push(vehicle);

    // Latest Position
    await prisma.vehicleLatestPosition.upsert({
      where: { vehicleId: vehicle.id },
      update: {},
      create: {
        tenantId: tenant1.id,
        vehicleId: vehicle.id,
        latitude: city.lat + (Math.random() - 0.5) * 0.05,
        longitude: city.lng + (Math.random() - 0.5) * 0.05,
        speedKmh: i <= 18 && i > 12 ? 52 + (i % 15) : 0,
        heading: (i * 35) % 360,
        lastEventId: `seed-evt-${i}`,
        occurredAt: new Date(),
      },
    });
  }

  // 6. Customers (25)
  const customers = [];
  for (let i = 1; i <= 25; i++) {
    const city = CITIES[i % CITIES.length];
    const isDemoCustomer = i === 1;
    const customer = await prisma.customer.create({
      data: {
        tenantId: tenant1.id,
        userId: isDemoCustomer ? createdUsers['customer@routesphere.io'] : undefined,
        name: isDemoCustomer ? 'Rohan Mehta' : `Enterprise Client ${i}`,
        email: isDemoCustomer ? 'customer@routesphere.io' : `client${i}@example.in`,
        phone: `+91-989300${1000 + i}`,
        company: isDemoCustomer ? 'Mehta Traders Pvt Ltd' : `Malwa Logistics Corp ${i}`,
        address: `Sector ${i}, Commercial Hub, ${city.name}`,
        city: city.name,
      },
    });
    customers.push(customer);
  }

  // 7. Shipments (50)
  const statuses: ShipmentStatus[] = [
    ShipmentStatus.CREATED,
    ShipmentStatus.READY_FOR_DISPATCH,
    ShipmentStatus.ASSIGNED,
    ShipmentStatus.IN_TRANSIT,
    ShipmentStatus.OUT_FOR_DELIVERY,
    ShipmentStatus.DELIVERED,
    ShipmentStatus.DELAYED,
  ];
  const priorities: Priority[] = [Priority.LOW, Priority.NORMAL, Priority.HIGH, Priority.URGENT];

  const shipments = [];
  for (let i = 1; i <= 50; i++) {
    const origin = CITIES[i % CITIES.length];
    const dest = CITIES[(i + 2) % CITIES.length];
    const status = statuses[i % statuses.length];
    const trk = `RS-2026-${String(10000 + i)}`;

    const shipment = await prisma.shipment.upsert({
      where: { trackingNumber: trk },
      update: {},
      create: {
        tenantId: tenant1.id,
        customerId: customers[i % customers.length].id,
        warehouseId: warehouses[i % warehouses.length].id,
        trackingNumber: trk,
        status,
        priority: priorities[i % priorities.length],
        pickupAddress: `Warehouse Gate ${i}, ${origin.name}`,
        pickupCity: origin.name,
        pickupLat: origin.lat,
        pickupLng: origin.lng,
        deliveryAddress: `Plot ${i * 3}, Market Road, ${dest.name}`,
        deliveryCity: dest.name,
        deliveryLat: dest.lat,
        deliveryLng: dest.lng,
        weightKg: 45 + (i % 10) * 25,
        packageCount: 1 + (i % 5),
        estimatedArrival: new Date(Date.now() + (i % 12) * 3600 * 1000),
        deliveredAt: status === ShipmentStatus.DELIVERED ? new Date() : undefined,
      },
    });
    shipments.push(shipment);
  }

  // 8. Route Plans (10)
  for (let i = 1; i <= 10; i++) {
    await prisma.routePlan.create({
      data: {
        tenantId: tenant1.id,
        name: `MP Corridor Route #${i} (${CITIES[i % CITIES.length].name} -> ${CITIES[(i + 1) % CITIES.length].name})`,
        vehicleId: vehicles[i % vehicles.length].id,
        driverId: drivers[i % drivers.length].id,
        status: i <= 5 ? 'PUBLISHED' : 'DRAFT',
        totalDistanceKm: 65 + i * 18.5,
        estimatedMins: 90 + i * 22,
        isOptimized: true,
        publishedAt: i <= 5 ? new Date() : undefined,
      },
    });
  }

  // 9. Maintenance Records
  for (let i = 1; i <= 6; i++) {
    await prisma.maintenanceRecord.create({
      data: {
        tenantId: tenant1.id,
        vehicleId: vehicles[i].id,
        serviceType: i % 2 === 0 ? 'Scheduled Oil & Brake Service' : 'Tire & Alignment Check',
        description: `Routine fleet maintenance for ${vehicles[i].vehicleNumber}`,
        cost: 3500 + i * 750,
        status: i <= 3 ? 'COMPLETED' : 'SCHEDULED',
        scheduledAt: new Date(Date.now() + i * 86400 * 1000),
        completedAt: i <= 3 ? new Date() : undefined,
      },
    });
  }

  // 10. Notifications
  await prisma.notification.createMany({
    data: [
      {
        tenantId: tenant1.id,
        userId: createdUsers['dispatcher@routesphere.io'],
        channel: 'IN_APP',
        title: 'Delayed Shipment Alert',
        message: 'Shipment RS-2026-10007 is experiencing traffic delay near Dewas.',
        status: 'SENT',
      },
      {
        tenantId: tenant1.id,
        userId: createdUsers['admin@routesphere.io'],
        channel: 'IN_APP',
        title: 'Maintenance Due',
        message: 'Vehicle MP-04-RS-2019 is scheduled for brake inspection tomorrow.',
        status: 'SENT',
      },
    ],
  });

  // 11. AI Knowledge Documents & Prompt Versions
  await prisma.promptVersion.upsert({
    where: { name_version: { name: 'logistics-assistant', version: 'v1.0.0' } },
    update: {},
    create: {
      name: 'logistics-assistant',
      version: 'v1.0.0',
      owner: 'ai-platform-team',
      template:
        'You are RouteSphere AI, a grounded logistics assistant. Answer strictly using authorized tenant records. Cite tracking numbers and document IDs. Never fabricate data.',
      isActive: true,
    },
  });

  await prisma.knowledgeDocument.create({
    data: {
      tenantId: tenant1.id,
      title: 'Bhopal-Indore Corridor SOP',
      sourceType: 'SOP',
      sourceRef: 'doc://sop/bhopal-indore-v1',
      accessScope: 'ALL',
      chunks: {
        create: [
          {
            chunkIndex: 0,
            content:
              'Standard transit time between Bhopal Central Hub and Indore Central Hub via NH-46/NH-52 is 3.5 to 4.5 hours for heavy trucks. Any delay exceeding 45 minutes triggers a DELAYED alert.',
            tokenCount: 38,
          },
        ],
      },
    },
  });

  // 12. Tenant 2 isolated data (for tenant isolation tests)
  await prisma.customer.create({
    data: {
      tenantId: tenant2.id,
      name: 'Metro Confidential Client',
      email: 'secret@metrofreight.io',
      phone: '+91-9999999999',
      address: 'Metro Tower, Mumbai',
      city: 'Mumbai',
    },
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
