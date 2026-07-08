/** Maps ASR registry sourceType (+ tier) to topic.topicType for intake */
export function mapSourceTypeToTopicType(sourceType: string, sourceTier?: string): string {
  switch (sourceType) {
    case "IRS":
      return "IRS";
    case "GOVERNMENT_ANNOUNCEMENT":
      return "GOVERNMENT_ANNOUNCEMENT";
    case "FINANCIAL_NEWS":
      return "FINANCIAL_NEWS";
    case "ECONOMIC_REPORT":
      return "ECONOMIC_DATA";
    case "BUSINESS_ARTICLE":
      return "BLOG";
    case "SOCIAL_TREND":
      return "SOCIAL_TREND";
    case "INTERNAL_MANUAL_TOPIC":
      return "INTERNAL_MANUAL_TOPIC";
    case "BOOK_CONTENT":
      return "BLOG";
    default:
      if (sourceTier === "T1") return "IRS";
      if (sourceTier === "T5" || sourceTier === "T6") return "FINANCIAL_NEWS";
      return "BLOG";
  }
}

export const TOPIC_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "IRS", label: "IRS guidance" },
  { value: "GOVERNMENT_ANNOUNCEMENT", label: "Government / state tax" },
  { value: "FINANCIAL_NEWS", label: "Financial news" },
  { value: "ECONOMIC_DATA", label: "Economic data" },
  { value: "SOCIAL_TREND", label: "Social / trend" },
  { value: "BLOG", label: "Educational blog" },
  { value: "INTERNAL_MANUAL_TOPIC", label: "Internal / manual" }
];

export function topicTypeLabel(value: string): string {
  return TOPIC_TYPE_OPTIONS.find((o) => o.value === value)?.label ?? value.replace(/_/g, " ");
}
