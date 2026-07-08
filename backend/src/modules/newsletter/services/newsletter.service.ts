import { logger } from '../../../config/logger';
import { newsletterRepository } from './newsletter.repository';
import { type NewsletterSubscriptionEntity } from '../models/newsletter.schema';
import { sendNewsletterEmails } from '../../../lib/email.service';

export class NewsletterService {
  constructor(private readonly repository = newsletterRepository) {}

  async subscribe(email: string): Promise<NewsletterSubscriptionEntity> {
    const subscription = await this.repository.subscribe(email);

    logger.info('Newsletter subscription created', {
      email: subscription.email,
      subscriptionId: subscription.id,
    });

    // Send emails asynchronously (don't wait for them)
    sendNewsletterEmails(subscription.email, {
      company_name: String(process.env.COMPANY_NAME || 'Peach State CPA'),
      website_url: String(process.env.WEBSITE_URL || 'https://yourdomain.com'),
      website_host: String(process.env.WEBSITE_HOST || 'yourdomain.com'),
      support_email: String(process.env.SUPPORT_EMAIL || 'support@yourdomain.com'),
      phone: String(process.env.PHONE || '(123) 456-7890'),
      phone_href: `tel:${String(process.env.PHONE_HREF || '1234567890')}`,
      address: String(process.env.ADDRESS || 'Your Address'),
      tagline: String(process.env.TAGLINE || 'Your tagline here'),
      current_year: new Date().getFullYear(),
      subscribed_at: new Date().toLocaleString(),
    }).catch((error) => {
      logger.error('Failed to send newsletter emails', { error, email: subscription.email });
    });

    return subscription;
  }
}

export const newsletterService = new NewsletterService();
