import { Router, Request, Response } from 'express';

const router = Router();

/**
 * Legacy Dropbox OAuth endpoints were removed when moving to Oracle Object Storage.
 * Keeping the route stubs avoids 404s for older clients but always returns a helpful response.
 */
const sendDisabled = (_req: Request, res: Response) => {
  res.status(410).json({
    error: 'Dropbox OAuth flow has been disabled. The app now uses Oracle Object Storage API keys.',
  });
};

router.get('/dropbox/login', sendDisabled);
router.get('/dropbox/callback', sendDisabled);

export default router;
