import { prisma } from '../../../../lib/prisma';
import { RoleType } from '../../models/enums';

const DEFAULT_REVIEWER = process.env.BAE_DEFAULT_REVIEWER_NAME ?? 'Priya Sharma';
const DEFAULT_APPROVER = process.env.BAE_DEFAULT_APPROVER_NAME ?? 'Marcus Thompson';

export function pickWorkPacketActorNames(input: {
  reviewerUserName?: string | null;
  latestApproverName?: string | null;
  ownerCpaName?: string | null;
}): { reviewerName: string; approverName: string } {
  return {
    reviewerName: input.reviewerUserName ?? DEFAULT_REVIEWER,
    approverName:
      input.latestApproverName ?? input.ownerCpaName ?? DEFAULT_APPROVER,
  };
}

export async function resolveWorkPacketActors(params: {
  reviewerId: string;
  contentAssetId: string;
}): Promise<{ reviewerName: string; approverName: string }> {
  const [reviewer, latestApproval, ownerCpa] = await Promise.all([
    prisma.user.findUnique({
      where: { id: params.reviewerId },
      select: { userName: true },
    }),
    prisma.approvalRecord.findFirst({
      where: {
        contentId: params.contentAssetId,
        approverUserId: { not: null },
      },
      orderBy: { createdAt: 'desc' },
      include: { approver: { select: { userName: true } } },
    }),
    prisma.user.findFirst({
      where: { roleType: RoleType.OWNER_CPA, activeFlag: true },
      select: { userName: true },
      orderBy: { createdAt: 'asc' },
    }),
  ]);

  return pickWorkPacketActorNames({
    reviewerUserName: reviewer?.userName,
    latestApproverName: latestApproval?.approver?.userName,
    ownerCpaName: ownerCpa?.userName,
  });
}
