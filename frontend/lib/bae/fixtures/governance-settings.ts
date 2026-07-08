// Source: BAE Architecture §6.1 #13 — Settings / Governance

import type { GovernanceRole, GovernanceSetting } from "../types/dashboard.types";
import { PermissionLevel, RoleType } from "../types/enums";

export const governanceRolesFixture: GovernanceRole[] = [
  {
    userName: "Marcus Thompson",
    email: "marcus@peachstatecpa.com",
    roleType: RoleType.OWNER_CPA,
    permissionLevel: PermissionLevel.ADMIN,
    canApprovePublicRelease: true
  },
  {
    userName: "Priya Sharma",
    email: "priya@peachstatecpa.com",
    roleType: RoleType.ADMIN,
    permissionLevel: PermissionLevel.APPROVER,
    canApprovePublicRelease: false
  },
  {
    userName: "Jordan Lee",
    email: "jordan@peachstatecpa.com",
    roleType: RoleType.TECHNICAL_BUILDER,
    permissionLevel: PermissionLevel.OPERATOR,
    canApprovePublicRelease: false
  },
  {
    userName: "Carlos Rivera",
    email: "carlos@peachstatecpa.com",
    roleType: RoleType.SUPPORT_USER,
    permissionLevel: PermissionLevel.READ_ONLY,
    canApprovePublicRelease: false
  }
];

export const governanceSettingsFixture: GovernanceSetting[] = [
  {
    id: "gov-001",
    label: "No-Auto-Publish",
    value: "Enabled",
    description: "All public content requires CPA approval before release."
  },
  {
    id: "gov-002",
    label: "Source Evidence Required",
    value: "Enabled",
    description: "Claims must trace to approved source registry entries."
  },
  {
    id: "gov-003",
    label: "CTA Governance",
    value: "Enabled",
    description: "Booking CTAs must match consultation capacity."
  },
  {
    id: "gov-004",
    label: "Audit Logging",
    value: "Enabled",
    description: "All approvals, edits, publishing, and errors are logged."
  }
];
