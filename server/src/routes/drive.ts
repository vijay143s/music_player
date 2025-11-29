import { Router, Request, Response } from 'express';
// Placeholder Google Drive routes
// Switchable provider: using Dropbox implementation
import { listAudioFiles } from '../services/dropbox';

const router = Router();

router.get('/list', async (_req: Request, res: Response) => {
  try {
    const files = await listAudioFiles();
    res.json({ files });
  } catch (err:any) {
    res.status(500).json({ error: err.message || 'Drive list failed' });
  }
});

export default router;
