import type { WorkPacketData } from '../models/work-packet.types';

type ApprovalNoteRow = {
  approvalStatus: string;
  approvalNotes: string | null;
};

/** Reviewer send-back note — survives work-packet rebuilds and version rollbacks */
export function resolveRevisionNote(params: {
  workPacketData?: WorkPacketData | null;
  topicStatus: string;
  approvalRecords: ApprovalNoteRow[];
}): string | null {
  const fromWorkPacket = params.workPacketData?.revisionNote?.trim();
  if (fromWorkPacket) return fromWorkPacket;

  const revisionRecord = params.approvalRecords.find(
    (row) => row.approvalStatus === 'REVISION_REQUIRED' && row.approvalNotes?.trim(),
  );
  if (revisionRecord?.approvalNotes?.trim()) {
    return revisionRecord.approvalNotes.trim();
  }

  return null;
}
