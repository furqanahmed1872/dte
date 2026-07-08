// Source: BAE Architecture §6.1 #12 — Media / Video Assets

import type { MediaAssetRow } from "../types/dashboard.types";
import { AssetType } from "../types/enums";

export const mediaAssetsFixture: MediaAssetRow[] = [
  {
    id: "f2000001-0000-0000-0000-000000000001",
    assetName: "Q3 Tax Planning — Hero Graphic (LinkedIn)",
    assetType: AssetType.IMAGE,
    approvalStatus: "APPROVED",
    usageRestriction: "BAE campaigns only — Q3 2025",
    uploadedBy: "Jordan Lee"
  },
  {
    id: "f2000001-0000-0000-0000-000000000002",
    assetName: "Marcus — 60s Tax Checkup Reel",
    assetType: AssetType.VIDEO_CLIP,
    approvalStatus: "APPROVED",
    usageRestriction: "Instagram and TikTok use only",
    uploadedBy: "Jordan Lee"
  },
  {
    id: "media-003",
    assetName: "Georgia Tax Rate Infographic",
    assetType: AssetType.IMAGE,
    approvalStatus: "PENDING",
    usageRestriction: "Blog and LinkedIn — pending CPA review",
    uploadedBy: "Jordan Lee"
  }
];
