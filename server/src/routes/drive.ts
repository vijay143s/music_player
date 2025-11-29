import { Router, Request, Response } from 'express';
import multer from 'multer';
// Placeholder Google Drive routes
// Switchable provider: using Dropbox implementation
import { deleteAudioFile, listAudioFiles, uploadAudioFile } from '../services/dropbox';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

const parsedThreshold = Number(process.env.FILE_DUPLICATE_THRESHOLD ?? 0.7);
const SIMILARITY_THRESHOLD = Number.isFinite(parsedThreshold)
  ? Math.min(Math.max(parsedThreshold, 0), 1)
  : 0.7;
const DELETE_PASSWORD = process.env.DELETE_PASSWORD ?? 'delete143$';

interface UploadedFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

type MulterArrayRequest = Request & { files?: UploadedFile[]; file?: UploadedFile };

const normalizeName = (name: string): string =>
  name
    .toLowerCase()
    .replace(/\.[^/.]+$/, '')
    .replace(/[0-9]+/g, '')
    .replace(/[^a-z]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const sanitizeFileName = (rawName: string) => {
  const trimmed = rawName.trim();
  const lastDot = trimmed.lastIndexOf('.');
  const base = lastDot > 0 ? trimmed.slice(0, lastDot) : trimmed;
  const extension = lastDot > 0 ? trimmed.slice(lastDot) : '';

  const cleanedBase = base
    .replace(/[0-9]+/g, '')
    .replace(/[^a-zA-Z]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const safeBase = cleanedBase || 'Track';
  const sanitizedBase = safeBase.replace(/\s+/g, ' ').trim();
  const sanitizedFileName = extension ? `${sanitizedBase}${extension}` : sanitizedBase;

  return {
    sanitizedFileName,
    sanitizedBase,
  };
};

const levenshteinDistance = (source: string, target: string): number => {
  if (source === target) return 0;
  if (!source.length) return target.length;
  if (!target.length) return source.length;

  let previous = new Array(target.length + 1).fill(0);
  let current = new Array(target.length + 1).fill(0);

  for (let j = 0; j <= target.length; j += 1) {
    previous[j] = j;
  }

  for (let i = 1; i <= source.length; i += 1) {
    current[0] = i;
    const sourceChar = source.charAt(i - 1);

    for (let j = 1; j <= target.length; j += 1) {
      const cost = sourceChar === target.charAt(j - 1) ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }

    const temp = previous;
    previous = current;
    current = temp;
  }

  return previous[target.length];
};

const computeSimilarity = (a: string, b: string): number => {
  const normalizedA = normalizeName(a);
  const normalizedB = normalizeName(b);

  if (!normalizedA && !normalizedB) return 1;
  if (!normalizedA || !normalizedB) return 0;

  const maxLength = Math.max(normalizedA.length, normalizedB.length);
  if (maxLength === 0) return 1;

  const distance = levenshteinDistance(normalizedA, normalizedB);
  return 1 - distance / maxLength;
};

router.get('/list', async (_req: Request, res: Response) => {
  try {
    const files = await listAudioFiles();
    const totalSize = files.reduce((sum, file) => sum + (file.size ?? 0), 0);
    res.json({ files, totalSize });
  } catch (err:any) {
    res.status(500).json({ error: err.message || 'Drive list failed' });
  }
});

router.post('/upload', upload.array('files', 20), async (req: Request, res: Response) => {
  const multerRequest = req as MulterArrayRequest;
  const incomingFiles: UploadedFile[] = Array.isArray(multerRequest.files)
    ? multerRequest.files
    : multerRequest.file
    ? [multerRequest.file]
    : [];

  if (!incomingFiles.length) {
    res.status(400).json({ error: 'No files uploaded. Provide files under the "files" field.' });
    return;
  }

  try {
    const existingFiles = await listAudioFiles();

    const uploaded: Array<{ name: string; id: string }> = [];
    const skipped: Array<{ name: string; conflictWith: string; similarity: number }> = [];
    const failed: Array<{ name: string; error: string }> = [];

    for (const file of incomingFiles) {
      let sanitizedName = file.originalname;
      try {
        const currentName = file.originalname;
        const { sanitizedFileName } = sanitizeFileName(currentName);
        sanitizedName = sanitizedFileName;
        let bestMatchScore = 0;
        let bestMatchName: string | null = null;

        for (const existing of existingFiles) {
          const similarity = computeSimilarity(existing.name, sanitizedFileName);
          if (similarity > bestMatchScore) {
            bestMatchScore = similarity;
            bestMatchName = existing.name;
          }
        }

        if (bestMatchScore >= SIMILARITY_THRESHOLD && bestMatchName) {
          const sanitizedConflict = sanitizeFileName(bestMatchName).sanitizedFileName;
          skipped.push({ name: sanitizedFileName, conflictWith: sanitizedConflict, similarity: bestMatchScore });
          continue;
        }

        const uploadedFile = await uploadAudioFile(sanitizedFileName, file.buffer);
        uploaded.push({ name: uploadedFile.name, id: uploadedFile.id });
        existingFiles.push(uploadedFile);
      } catch (uploadErr: any) {
        failed.push({ name: sanitizedName, error: uploadErr?.message || 'Upload failed' });
      }
    }

    const statusCode = uploaded.length ? 201 : skipped.length ? 409 : 500;
    res.status(statusCode).json({ uploaded, skipped, failed });
  } catch (err: any) {
    console.error('Batch upload failed', err);
    res.status(500).json({ error: err?.message || 'Upload failed' });
  }
});

router.delete('/file', async (req: Request, res: Response) => {
  const { path, password } = req.body ?? {};

  if (typeof password !== 'string' || password !== DELETE_PASSWORD) {
    res.status(403).json({ error: 'Invalid delete password.' });
    return;
  }

  if (typeof path !== 'string' || !path.trim()) {
    res.status(400).json({ error: 'File path required.' });
    return;
  }

  try {
    await deleteAudioFile(path.trim());
    res.status(200).json({ success: true });
  } catch (err: any) {
    console.error('File delete failed', err);
    res.status(500).json({ error: err?.message || 'Delete failed' });
  }
});

export default router;
