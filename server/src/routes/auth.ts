import { Router, Request, Response } from 'express';
import dotenv from 'dotenv';
import { Dropbox } from 'dropbox';
import crypto from 'crypto';

dotenv.config();

const router = Router();

// In-memory state store for CSRF protection (prototype-only)
const stateStore = new Map<string, number>();

router.get('/dropbox/login', (req: Request, res: Response) => {
  const appKey = process.env.DROPBOX_APP_KEY;
  const redirectUri = process.env.DROPBOX_REDIRECT_URI;
  if (!appKey || !redirectUri) {
    res.status(500).json({ error: 'Dropbox OAuth not configured (APP KEY/REDIRECT URI missing)' });
    return;
  }
  const state = crypto.randomBytes(16).toString('hex');
  stateStore.set(state, Date.now());

  const scopes = encodeURIComponent('files.metadata.read files.content.read');
  const authUrl = `https://www.dropbox.com/oauth2/authorize?response_type=code&client_id=${encodeURIComponent(appKey)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}&token_access_type=offline&scope=${scopes}`;
  res.redirect(authUrl);
});

router.get('/dropbox/callback', async (req: Request, res: Response) => {
  const { code, state } = req.query as { code?: string; state?: string };
  const appKey = process.env.DROPBOX_APP_KEY;
  const appSecret = process.env.DROPBOX_APP_SECRET;
  const redirectUri = process.env.DROPBOX_REDIRECT_URI;

  if (!code || !state) {
    res.status(400).json({ error: 'Missing code/state' });
    return;
  }
  if (!stateStore.has(state)) {
    res.status(400).json({ error: 'Invalid state' });
    return;
  }
  // Optional: expire state
  stateStore.delete(state);

  if (!appKey || !appSecret || !redirectUri) {
    res.status(500).json({ error: 'Dropbox OAuth not configured' });
    return;
  }

  try {
    const fetchImpl = (global as any).fetch ?? require('node-fetch');
    // Exchange code for token via OAuth2 token endpoint
    const params = new URLSearchParams({
      code,
      grant_type: 'authorization_code',
      client_id: appKey,
      client_secret: appSecret,
      redirect_uri: redirectUri,
    });
    const response = await fetchImpl('https://api.dropboxapi.com/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(text);
    }
    const tokenRes = await response.json();
    const accessToken = tokenRes.access_token as string;
    const refreshToken = tokenRes.refresh_token as string | undefined; // if offline access is granted

    // TODO: persist tokens per user in DB and issue your own session/JWT.
    // For prototype, store in memory and show a success message.
    process.env.DROPBOX_ACCESS_TOKEN = accessToken;

    res.send('Dropbox OAuth success. Access token set for prototype server. You can close this tab.');
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Token exchange failed' });
  }
});

export default router;
