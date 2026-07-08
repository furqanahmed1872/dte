import { type Request, type Response } from 'express';
import { contentIngestSchema } from '../models/content-ingest.schema';
import { papContentIngestService } from '../services/content-ingest.service';

export class PapContentIngestController {
  constructor(private readonly service = papContentIngestService) {}

  ingest = async (req: Request, res: Response): Promise<void> => {
    const input = contentIngestSchema.parse(req.body ?? {});
    const data = await this.service.ingest(input);
    res.status(201).json({ success: true, data });
  };
}

export const papContentIngestController = new PapContentIngestController();
