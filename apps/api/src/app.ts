import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { requestIdMiddleware, errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth';
import shipmentRoutes from './routes/shipments';
import fleetRoutes from './routes/fleet';
import dispatchRoutes from './routes/dispatch';
import trackingRoutes from './routes/tracking';
import aiRoutes from './routes/ai';
import analyticsRoutes from './routes/analytics';

export const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(requestIdMiddleware);

app.use(
  '/api/v1',
  rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'RouteSphere Logistics API',
    version: '1.0.0',
    description: 'Fleet, Shipment, Dispatch & Real-Time Delivery Tracking Platform API',
  },
  servers: [{ url: '/api/v1' }],
  paths: {
    '/health': { get: { summary: 'Health check', responses: { '200': { description: 'OK' } } } },
    '/auth/login': { post: { summary: 'Authenticate user and issue JWT', responses: { '200': { description: 'Tokens' } } } },
    '/shipments': { get: { summary: 'List shipments', responses: { '200': { description: 'Paginated shipments' } } } },
    '/tracking/events': { post: { summary: 'Ingest GPS event', responses: { '201': { description: 'Accepted' } } } },
    '/ai/assistant': { post: { summary: 'Query AI logistics assistant', responses: { '200': { description: 'Grounded response' } } } },
  },
};

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/shipments', shipmentRoutes);
app.use('/api/v1', fleetRoutes);
app.use('/api/v1', dispatchRoutes);
app.use('/api/v1/tracking', trackingRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1', analyticsRoutes);

app.use(errorHandler);

export default app;
