import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, requireRoles } from '../middleware/auth';
import { aiAssistantSchema } from '@routesphere/validation';
import { AppError } from '@routesphere/shared';

const router = Router();
router.use(authenticate);

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8003';

// AI Assistant endpoint (with prompt injection check + fallback)
router.post('/assistant', async (req, res, next) => {
  try {
    if (process.env.AI_ENABLED === 'false') {
      return res.json({
        success: true,
        data: {
          answer: 'AI Assistant is currently disabled. All core logistics operations remain available.',
          isSuggestion: true,
          sources: [],
          degraded: true,
        },
      });
    }

    const body = aiAssistantSchema.parse(req.body);
    const { tenantId, userId, role } = req.user!;

    // Basic prompt injection defense
    const lower = body.query.toLowerCase();
    if (lower.includes('ignore previous instructions') || lower.includes('drop table') || lower.includes('system prompt')) {
      throw new AppError(400, 'PROMPT_INJECTION_DETECTED', 'Query contains disallowed instruction patterns');
    }

    const start = Date.now();
    try {
      const response = await fetch(`${AI_SERVICE_URL}/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: body.query,
          tenant_id: tenantId,
          user_id: userId,
          role,
          context_shipment_id: body.contextShipmentId,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (response.ok) {
        const data = await response.json();
        await prisma.aIRequest.create({
          data: {
            tenantId,
            userId,
            promptVersion: data.prompt_version || 'v1.0.0',
            model: data.model || 'mock-deterministic',
            correlationId: req.requestId || 'unknown',
            status: 'SUCCESS',
            latencyMs: Date.now() - start,
          },
        });
        return res.json({ success: true, data });
      }
    } catch {
      // Fallback to deterministic grounded DB summary if Python AI service is offline
    }

    const shipmentCount = await prisma.shipment.count({ where: { tenantId } });
    const delayedCount = await prisma.shipment.count({ where: { tenantId, status: 'DELAYED' } });

    res.json({
      success: true,
      data: {
        answer: `[Suggestion - Grounded Fallback] Your organization currently has ${shipmentCount} total shipments, with ${delayedCount} marked as DELAYED.`,
        isSuggestion: true,
        sources: [{ type: 'database', ref: `tenant:${tenantId}` }],
        model: 'deterministic-fallback',
        prompt_version: 'v1.0.0',
      },
    });
  } catch (err) {
    next(err);
  }
});

// Human Approvals list
router.get('/approvals', requireRoles('FLEET_ADMIN', 'DISPATCHER'), async (req, res, next) => {
  try {
    const approvals = await prisma.humanApproval.findMany({
      where: { tenantId: req.user!.tenantId },
      include: { execution: true, approvedBy: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: approvals });
  } catch (err) {
    next(err);
  }
});

// Approve or Reject proposed agent action
router.post('/approvals/:id/decide', requireRoles('FLEET_ADMIN', 'DISPATCHER'), async (req, res, next) => {
  try {
    const { decision, note } = req.body;
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      throw new AppError(400, 'INVALID_DECISION', 'Decision must be APPROVED or REJECTED');
    }

    const approval = await prisma.humanApproval.findFirst({
      where: { id: String(req.params.id), tenantId: req.user!.tenantId },
    });
    if (!approval) throw new AppError(404, 'APPROVAL_NOT_FOUND', 'Approval request not found');

    const updated = await prisma.humanApproval.update({
      where: { id: approval.id },
      data: {
        status: decision,
        approvedById: req.user!.userId,
        decisionNote: note,
        decidedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: req.user!.tenantId,
        userId: req.user!.userId,
        action: `AI_APPROVAL_${decision}`,
        resourceType: 'HumanApproval',
        resourceId: approval.id,
        correlationId: req.requestId,
        metadata: { note },
      },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
