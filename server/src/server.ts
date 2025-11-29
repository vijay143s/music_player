import express, { Request, Response } from 'express';
import cors from 'cors';
import morgan from 'morgan';
import driveRouter from './routes/drive';
import streamRouter from './routes/stream';
import authRouter from './routes/auth';
import usersRouter from './routes/users';

export const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

app.use('/api/drive', driveRouter);
app.use('/api/stream', streamRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
