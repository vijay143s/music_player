/*
 Google Drive service abstraction.
 TODO: Implement proper OAuth2 flow for per-user drive access.
 For initial prototype we can use a service account or API key (NOT recommended for user content streaming).
*/
import { Request, Response } from 'express';

// Stub types
export interface DriveAudioFile {
  id: string;
  name: string;
  mimeType: string;
  size?: number;
}

export async function listAudioFiles(): Promise<DriveAudioFile[]> {
  // TODO: Call Google Drive API: files.list with q filtering by mimeType contains 'audio/'
  return [
    { id: 'example-id-1', name: 'Sample Track.mp3', mimeType: 'audio/mpeg', size: 123456 },
  ];
}

export async function streamFile(req: Request, res: Response): Promise<void> {
  const { fileId } = req.params;
  const range = req.headers.range; // e.g. bytes=0-

  // TODO: Use googleapis drive.files.get({ fileId, alt: 'media' }) and support Range by passing headers
  // For now send placeholder response so frontend can be wired.
  if (!fileId) {
    res.status(400).json({ error: 'fileId required' });
    return;
  }
  // Placeholder: send a 204 indicating no content (replace with actual streaming pipe)
  res.status(204).end();
}
