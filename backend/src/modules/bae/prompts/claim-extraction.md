Extract atomic factual claims from excerpts. Output JSON only.

Each claim must include:
- claimId
- claimText
- excerpt (verbatim substring)
- supportSufficiency: SUPPORTED | PARTIALLY_SUPPORTED | UNSUPPORTED

If the excerpt does not support the claim, use UNSUPPORTED.
