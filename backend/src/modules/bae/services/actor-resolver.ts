import { prisma } from '../../../lib/prisma';
import { ForbiddenError } from '../../../errors/app-error';
import { PermissionLevel, TransitionActorType } from '../models/enums';
import { type UserActor } from '../models/content-lifecycle.types';

/**
 * Resolves the authenticated user (JWT `sub`/`email`) to their `permissionLevel` so the
 * content lifecycle service has a real `userId` + `permissionLevel` to record as the
 * approver/triggering actor. Auth identity and BAE actor are the same `User` row, so
 * this only fails if the account has been deactivated since the token was issued.
 */
export async function resolveUserActor(email: string): Promise<UserActor> {
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.activeFlag) {
    throw new ForbiddenError('This account is not active');
  }

  const permissionLevel = user.permissionLevel as PermissionLevel;
  if (!Object.values(PermissionLevel).includes(permissionLevel)) {
    throw new ForbiddenError(`User ${user.id} has an unrecognized permission level`);
  }

  return { type: TransitionActorType.USER, userId: user.id, permissionLevel };
}
