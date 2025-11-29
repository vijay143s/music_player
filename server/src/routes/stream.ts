import { Router } from 'express';
// Use Dropbox streaming proxy
import { streamFile } from '../services/objectStorage';
import type { Request, Response } from 'express';

const router = Router();

const streamHandler = async (req: Request, res: Response) => {
  try {
    await streamFile(req, res);
  } catch (err:any) {
    console.error(err);
    res.status(500).end('Streaming error');
  }
};

// Support query param usage: /api/stream?path=/music/song.mp3
router.get('/', streamHandler);
// Legacy single segment fallback
router.get('/:fileId', streamHandler);

export default router;
