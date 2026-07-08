import type { ConfidentialityCheck } from "@/lib/bae/types/dashboard.types";

type ApprovalConfidentialityProps = {
  confidentialityCheck: ConfidentialityCheck;
  plainLanguage?: boolean;
};

export function ApprovalConfidentiality({
  confidentialityCheck,
  plainLanguage = false
}: ApprovalConfidentialityProps) {
  const { status, note } = confidentialityCheck;

  if (plainLanguage) {
    if (status === "CLEAR") {
      return <p className="text-sm">All clear — {note}</p>;
    }
    if (status === "RESOLVED") {
      return <p className="text-sm">Was flagged, now fixed — {note}</p>;
    }
    if (status === "FLAGGED") {
      return <p className="text-sm text-[#993C1D]">Possible private info — {note}</p>;
    }
    return null;
  }

  return (
    <div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide">Confidentiality</p>
      {status === "CLEAR" && (
        <p className="text-sm">
          <span className="text-[#0F6E56]">✓ Clear</span>
          <span className="text-muted-foreground"> — </span>
          <span>{note}</span>
        </p>
      )}
      {status === "RESOLVED" && (
        <p className="text-sm">
          <span className="text-[#0F6E56]">✓ Resolved</span>
          <span className="text-muted-foreground"> — </span>
          <span>&quot;{note}&quot;</span>
        </p>
      )}
      {status === "FLAGGED" && (
        <p className="text-sm">
          <span className="text-[#993C1D]">✕ Flagged</span>
          <span className="text-muted-foreground"> — </span>
          <span>&quot;{note}&quot;</span>
        </p>
      )}
    </div>
  );
}
