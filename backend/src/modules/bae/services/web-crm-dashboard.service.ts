import type { ScreenIssueDto } from '../models/web-crm-dashboard.types';
import type { UpdateCrmLeadInput } from '../models/web-crm-dashboard.schema';
import { webDashboardRepository } from '../repositories/web-dashboard.repository';
import { crmDashboardRepository } from '../repositories/crm-dashboard.repository';

export class WebCrmDashboardService {
  listWebAssets() {
    return webDashboardRepository.listWebAssets();
  }

  listCrmAttribution() {
    return crmDashboardRepository.listLeads();
  }

  updateCrmLead(id: string, input: UpdateCrmLeadInput) {
    return crmDashboardRepository.updateLead(id, input);
  }

  async listScreenIssues(context: 'web' | 'crm'): Promise<ScreenIssueDto[]> {
    if (context === 'web') return this.buildWebIssues();
    return this.buildCrmIssues();
  }

  private async buildWebIssues(): Promise<ScreenIssueDto[]> {
    const rows = await webDashboardRepository.listWebAssets();
    const issues: ScreenIssueDto[] = [];

    for (const row of rows) {
      if (row.dashboardStatus === 'Drafting' && !row.ctaLabel) {
        issues.push({
          id: `web-issue-cta-${row.id}`,
          context: 'web',
          title: `${row.title} — missing CTA assignment`,
          description: 'Page is in drafting with no CTA label or destination route.',
          actionNeeded: 'Assign CTA and route through Routing & CTA before publish.',
          itemId: row.id,
        });
      }

      if (
        row.urlLiveStatus === 'live' &&
        (row.internalLinkCount ?? 0) === 0 &&
        row.contentType === 'LANDING_PAGE'
      ) {
        issues.push({
          id: `web-issue-links-${row.id}`,
          context: 'web',
          title: `${row.title} — zero internal links`,
          description: 'Published page has no internal links to sibling cluster content.',
          actionNeeded: `Add internal links to ${row.seoCluster} cluster pages.`,
          itemId: row.id,
        });
      }

      if (row.dashboardStatus === 'Approved' && !row.publishedAt) {
        issues.push({
          id: `web-issue-schedule-${row.id}`,
          context: 'web',
          title: `${row.title} — approved but not scheduled`,
          description: 'Content is approved but has no published blog pack or schedule date.',
          actionNeeded: 'Schedule or publish the blog platform pack.',
          itemId: row.id,
        });
      }
    }

    return issues;
  }

  private async buildCrmIssues(): Promise<ScreenIssueDto[]> {
    const rows = await crmDashboardRepository.listLeads();
    const issues: ScreenIssueDto[] = [];
    const now = Date.now();

    for (const row of rows) {
      const capturedMs = row.capturedAt ? new Date(row.capturedAt).getTime() : now;
      const hoursSinceCapture = (now - capturedMs) / (1000 * 60 * 60);

      if (
        !row.followUpOwner &&
        ['CAPTURED', 'UNREVIEWED', 'CONTACTED'].includes(row.leadStatus) &&
        hoursSinceCapture >= 48
      ) {
        issues.push({
          id: `crm-issue-owner-${row.id}`,
          context: 'crm',
          title: `${row.leadName} — follow-up owner not assigned`,
          description: 'Captured lead has no follow-up owner after 48 hours.',
          actionNeeded: 'Assign follow-up owner and move to Follow-Up Needed if appropriate.',
          itemId: row.id,
        });
      }

      if (row.leadStatus === 'CONSULTATION_BOOKED' && !row.notes?.trim()) {
        issues.push({
          id: `crm-issue-notes-${row.id}`,
          context: 'crm',
          title: `${row.leadName} — consultation notes incomplete`,
          description: 'Consultation is booked but pre-call notes are incomplete.',
          actionNeeded: 'Complete service interest notes before consultation date.',
          itemId: row.id,
        });
      }
    }

    return issues;
  }
}

export const webCrmDashboardService = new WebCrmDashboardService();
