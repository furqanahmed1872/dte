// Source: BAE Architecture §6.1 — Executive quick queues

import type { ExecutiveQueues } from "../types/dashboard.types";

export const executiveQueuesFixture: ExecutiveQueues = {
  approvalPending: [
    {
      id: "f5000001-0000-0000-0000-000000000002",
      title: "Georgia Income Tax Rate Change — Blog Draft",
      status: "CPA Review Pending",
      assignee: "Marcus Thompson",
      updatedAt: "2025-07-19T16:00:00Z"
    }
  ],
  blocked: [
    {
      id: "e0000001-0000-0000-0000-000000000003",
      title: "IRS Notice CP2000 — Awaiting source packet",
      status: "Blocked/Error",
      assignee: "Jordan Lee",
      updatedAt: "2025-07-18T14:00:00Z"
    }
  ],
  newLeads: [
    {
      id: "f8000001-0000-0000-0000-000000000002",
      title: "David Chen — Blog lead",
      status: "Captured",
      updatedAt: "2025-07-20T11:00:00Z",
      href: "/dashboard/pap?leadId=f8000001-0000-0000-0000-000000000002"
    }
  ]
};
