const MID_YEAR_TAX_DRAFT = `Most small business owners don't realize they're underpaying their 2025 taxes — until Q4 hits. By then, estimated payment deadlines have passed, withholding may be misaligned with actual income, and penalty exposure is already building.

## Why mid-year matters

The IRS expects taxpayers to pay tax as income is earned. For business owners, that usually means quarterly estimated payments plus adequate withholding from W-2 wages or guaranteed payments. Waiting until year-end compresses planning into a few weeks and often forces reactive decisions.

A mid-year checkup gives you time to:

- Reconcile year-to-date profit against your original tax projection
- Adjust estimated payments before Q3 and Q4 due dates
- Identify deduction opportunities while records are still accessible
- Coordinate entity-level and personal tax planning before December

## Step 1: Compare projections to actuals

Pull your profit-and-loss statement through June and compare it to the forecast you used when you set withholding or estimated payments in January. If revenue is ahead of plan, your effective tax rate may still be correct — but only if expenses scaled proportionally.

Pay attention to:

- One-time income spikes (asset sales, large contracts)
- Deferred revenue recognition differences
- Owner compensation changes that affect payroll tax

## Step 2: Review withholding and estimated payments

Underpayment penalties are calculated per quarter, not only at filing. If you underpaid Q1 or Q2, catching the gap in July still limits exposure for the remaining quarters.

For S-Corp owners, reasonable compensation and distribution mix affect both income tax and payroll tax. A mid-year salary review with documented comparables supports defensible positions if the IRS questions compensation levels.

## Step 3: Document planning decisions

Authority-appropriate tax content should reflect documented reasoning, not generic urgency. Record what you changed, why, and which source supports the position — IRS Publication 505 for withholding rules, entity-specific guidance for structure decisions, and state DOR materials where applicable.

## What to do next

If your mid-year review surfaces a gap, you still have runway to correct course before estimated payment due dates. The goal is informed action — not panic-driven moves that create audit risk or cash-flow strain.

Book a structured review with your CPA while there is still time to implement changes methodically.`;

const GEORGIA_TAX_DRAFT = `Georgia's flat tax rate transition creates planning opportunities for LLC operators — and a few traps for owners who adjust withholdings without reading the fine print.

## What changed in 2025

Georgia continues phasing in a flat individual income tax rate. For many pass-through business owners, the shift changes effective marginal rates on flow-through income reported on personal returns.

Before you change estimated payments:

1. Confirm how your LLC income flows to your personal return
2. Review whether Georgia sourcing rules affect multi-state operators
3. Coordinate Georgia adjustments with federal estimated tax timing

## Planning implications for LLC operators

LLCs taxed as disregarded entities or partnerships generally report Georgia income on the owner's individual return. A rate change does not automatically mean you owe less — deductions, credits, and other income sources still drive the bottom line.

Work with your advisor to model:

- **Withholding vs. estimated payments** — W-2 income from a related S-Corp or employer may need separate adjustment
- **Composite / non-resident considerations** if you serve clients outside Georgia
- **Record retention** for rate-change documentation supplied by Georgia DOR

## Authority note

This article summarizes publicly available Georgia Department of Revenue guidance. It is educational content — not individualized tax advice. Apply changes only after reviewing your specific facts with a licensed CPA.`;

export const APPROVAL_DRAFT_FIXTURES = {
  midYearTax: MID_YEAR_TAX_DRAFT,
  georgiaTax: GEORGIA_TAX_DRAFT,
  q3Prep: `Third-quarter estimated payments are due soon. Here's what business owners should verify before filing.

## Estimated payment checklist

- Confirm prior-quarter safe-harbor calculations
- Reconcile YTD profit to projection
- Verify state estimated payment portals and due dates
- Document any one-time items affecting taxable income

Use current IRS and state guidance — superseded procedures should not drive 2025 payment amounts.`,
  sCorp: `Thinking about S-Corp election? Understand compensation requirements and reasonable salary rules before you file Form 2553.

## Before you elect

S-Corp status can change how income is reported and how payroll taxes apply. Election timing, shareholder eligibility, and reasonable compensation documentation all matter.

## Reasonable compensation

The IRS expects officer-shareholders to pay themselves reasonable compensation before distributions. Unsupported low-salary strategies are a common exam issue.

## Next step

Review your facts with a CPA before relying on generic savings claims — every entity structure carries trade-offs.`
} as const;
