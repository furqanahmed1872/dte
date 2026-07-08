import { type Prisma } from '@prisma/client';
import { prisma } from '../../../lib/prisma';
import { type NewsletterSubscriptionEntity } from '../models/newsletter.schema';

const newsletterSelect = {
  id: true,
  email: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.NewsletterSubscriptionSelect;

type NewsletterRecord = Prisma.NewsletterSubscriptionGetPayload<{ select: typeof newsletterSelect }>;

export class NewsletterRepository {
  async subscribe(email: string): Promise<NewsletterSubscriptionEntity> {
    const row = await prisma.newsletterSubscription.upsert({
      where: { email },
      update: {},
      create: { email },
      select: newsletterSelect,
    });
    return toEntity(row);
  }

  async findByEmail(email: string): Promise<NewsletterSubscriptionEntity | null> {
    const row = await prisma.newsletterSubscription.findUnique({
      where: { email },
      select: newsletterSelect,
    });
    return row ? toEntity(row) : null;
  }
}

function toEntity(row: NewsletterRecord): NewsletterSubscriptionEntity {
  return { ...row };
}

export const newsletterRepository = new NewsletterRepository();
