import { type Request, type Response } from 'express';
import { type AuthenticatedRequest } from '../../../shared/auth/services/auth.guard';
import { UnauthorizedError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import { type PermissionLevel, type DestinationStatus } from '../models/enums';
import {
  assignRoutingSchema,
  createDestinationSchema,
  listDestinationsQuerySchema,
  retireDestinationSchema,
  updateDestinationSchema,
  verifyUrlSchema,
} from '../models/routing.schema';
import { ctaRoutingService } from '../services/cta-routing.service';
import { resolveUserActor } from '../services/actor-resolver';

async function resolveActor(req: Request) {
  const email = (req as AuthenticatedRequest).user?.email;
  if (!email) throw new UnauthorizedError('Authentication required');
  const userActor = await resolveUserActor(email);
  const user = await prisma.user.findUnique({ where: { id: userActor.userId } });
  return {
    userId: userActor.userId,
    name: user?.userName ?? email,
    permissionLevel: userActor.permissionLevel as PermissionLevel,
  };
}

export class RoutingController {
  constructor(private readonly service = ctaRoutingService) {}

  listQueue = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.listRoutingQueue();
    res.json({ success: true, data });
  };

  listDestinations = async (req: Request, res: Response): Promise<void> => {
    const query = listDestinationsQuerySchema.parse(req.query ?? {});
    const data = await this.service.listDestinations(query.status as DestinationStatus | undefined);
    res.json({ success: true, data });
  };

  createDestination = async (req: Request, res: Response): Promise<void> => {
    const input = createDestinationSchema.parse(req.body ?? {});
    const data = await this.service.createDestination(input);
    res.status(201).json({ success: true, data });
  };

  updateDestination = async (req: Request, res: Response): Promise<void> => {
    const input = updateDestinationSchema.parse(req.body ?? {});
    const data = await this.service.updateDestination(req.params.id as string, input);
    res.json({ success: true, data });
  };

  retireDestination = async (req: Request, res: Response): Promise<void> => {
    const input = retireDestinationSchema.parse(req.body ?? {});
    const data = await this.service.retireDestination(req.params.id as string, input.force);
    res.json({ success: true, data });
  };

  verifyUrl = async (req: Request, res: Response): Promise<void> => {
    const input = verifyUrlSchema.parse(req.body ?? {});
    const data = await this.service.verifyUrl(input.url);
    res.json({ success: true, data });
  };
}

export const routingController = new RoutingController();

export async function updateContentRouting(req: Request, res: Response): Promise<void> {
  const actor = await resolveActor(req);
  const input = assignRoutingSchema.parse(req.body ?? {});
  const data = await ctaRoutingService.assignRoutingToContentAsset(
    req.params.id as string,
    input,
    actor,
  );
  res.json({ success: true, data });
}
