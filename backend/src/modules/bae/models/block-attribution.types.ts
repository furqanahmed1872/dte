/** Per draft block — ties CPA-visible paragraph to evidence packet fetch log. */
export type DraftBlockAttribution = {
  blockIndex: number;
  blockKind: 'intro' | 'paragraph' | 'bullet' | 'quote';
  blockText: string;
  sourceRef: string;
  fetchLogId: string;
  businessKey: string;
  sourceName: string;
  pageUrl: string;
  quotedFragment: string;
  excerptHighlightStart: number;
  excerptHighlightEnd: number;
};

/** Full excerpt on file for a source (evidence packet / fetch log). */
export type SourceExcerptDetail = {
  fetchLogId: string;
  sourceRef: string;
  sourceName: string;
  businessKey: string;
  sourceTier: string | null;
  pageUrl: string | null;
  pageTitle: string | null;
  fullExcerpt: string;
  fetchedAt: string | null;
  parserUsed: string | null;
};

export type ExcerptBinding = {
  sourceRef: string;
  fetchLogId: string;
  businessKey: string;
  sourceName: string;
  pageUrl: string;
  text: string;
};
