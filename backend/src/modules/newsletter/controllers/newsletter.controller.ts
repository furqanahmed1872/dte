import { type Request, type Response } from 'express';
import { subscribeNewsletterSchema, type SubscribeNewsletterInput } from '../models/newsletter.schema';
import { newsletterService } from '../services/newsletter.service';

export class NewsletterController {
  constructor(private readonly service = newsletterService) {}

  subscribe = async (req: Request, res: Response): Promise<void> => {
    const result = subscribeNewsletterSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        success: false,
        errors: result.error.flatten().fieldErrors,
      });
      return;
    }

    const input = result.data as SubscribeNewsletterInput;
    const subscription = await this.service.subscribe(input.email);

    res.status(201).json({
      success: true,
      data: {
        id: subscription.id,
        email: subscription.email,
        createdAt: subscription.createdAt.toISOString(),
        updatedAt: subscription.updatedAt.toISOString(),
      },
    });
  };
}

export const newsletterController = new NewsletterController();
