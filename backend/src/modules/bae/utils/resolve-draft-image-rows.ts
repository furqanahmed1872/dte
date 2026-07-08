import type { DraftImageMeta } from '../utils/draft-image-metadata';
import { extractDraftImageMetadata, stripDraftImageMetadataBlock } from '../utils/draft-image-metadata';
import { isPersistedBlogImageUrl } from '../utils/image-url';

type PreviousImageMeta = {
  imageUrl: string;
  altText: string;
  description: string | null;
  tags: string[];
  placementKey: string | null;
  sectionHeading: string | null;
  sortOrder: number;
};

function matchPreviousImage(
  candidate: DraftImageMeta,
  previous: PreviousImageMeta[],
): PreviousImageMeta | undefined {
  const placement = candidate.placementKey?.toLowerCase();
  const heading = candidate.sectionHeading?.toLowerCase();

  return (
    previous.find(
      (row) =>
        placement &&
        row.placementKey?.toLowerCase() === placement &&
        isPersistedBlogImageUrl(row.imageUrl),
    ) ??
    previous.find(
      (row) =>
        heading &&
        row.sectionHeading?.toLowerCase() === heading &&
        isPersistedBlogImageUrl(row.imageUrl),
    ) ??
    previous.find(
      (row) => row.sortOrder === candidate.sortOrder && isPersistedBlogImageUrl(row.imageUrl),
    )
  );
}

export function resolveDraftImageRowsForPersist(params: {
  draftImages: DraftImageMeta[];
  draftBody: string;
  previousImages?: PreviousImageMeta[];
  preserveImageUrlsOnRegenerate?: boolean;
}): { images: DraftImageMeta[]; bodyWithoutMetadataBlock: string } {
  const bodyWithoutMetadataBlock = stripDraftImageMetadataBlock(params.draftBody);

  let images =
    params.draftImages.length > 0
      ? params.draftImages
      : extractDraftImageMetadata(params.draftBody);

  if (params.preserveImageUrlsOnRegenerate && params.previousImages?.length) {
    images = images.map((img) => {
      const previous = matchPreviousImage(img, params.previousImages!);
      if (!previous) return img;
      return {
        ...img,
        imageUrl: previous.imageUrl,
      };
    });
  }

  return { images, bodyWithoutMetadataBlock };
}
