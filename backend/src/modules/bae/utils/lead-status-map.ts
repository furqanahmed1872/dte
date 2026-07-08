/** Maps legacy BAE lead_status values to dashboard UI labels (stored as enum strings). */

const LEGACY_TO_UI: Record<string, string> = {
  NEW: 'CAPTURED',
  CONTACTED: 'CONTACTED',
  QUALIFIED: 'QUALIFIED',
  CONSULTATION_SCHEDULED: 'CONSULTATION_BOOKED',
  CLIENT_CONVERTED: 'CONVERTED_CLIENT',
  CLOSED_LOST: 'CLOSED_NO_FIT',
};

export function toUiLeadStatus(dbStatus: string): string {
  return LEGACY_TO_UI[dbStatus] ?? dbStatus;
}

export function normalizeLeadStatusForStorage(status: string): string {
  return status;
}
