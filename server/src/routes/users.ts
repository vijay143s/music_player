import { Router, Request, Response } from 'express';
import { addUser, getAllUsers } from '../services/userStore';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  try {
    const users = await getAllUsers();
    res.json({ users });
  } catch (error: any) {
    res.status(500).json({ error: error?.message ?? 'Unable to list users' });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const { displayName } = req.body ?? {};
    if (typeof displayName !== 'string') {
      return res.status(400).json({ error: 'displayName must be provided' });
    }
    const user = await addUser(displayName);
    res.status(201).json({ user });
  } catch (error: any) {
    res.status(400).json({ error: error?.message ?? 'Unable to add user' });
  }
});

export default router;
