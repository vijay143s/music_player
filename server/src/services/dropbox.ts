import { Request, Response } from 'express';
import dotenv from 'dotenv';
import { Dropbox } from 'dropbox';
import crossFetch from 'cross-fetch';

dotenv.config();

const baseFolder = process.env.DROPBOX_FOLDER || '/';

function getAccessToken(): string | undefined {
  const token = process.env.DROPBOX_ACCESS_TOKEN;
  if (!token) {
    console.warn('DROPBOX_ACCESS_TOKEN not set. Listing/streaming will fail until configured.');
  }
  return token;
}

function createClient(token: string) {
  return new Dropbox({ accessToken: token, fetch: crossFetch });
}

export interface TrackMetadata {
  album?: string;
  artist?: string;
  description?: string;
  genre?: string;
  mood?: string;
  artworkPath?: string;
  artworkUrl?: string;
  durationMs?: number;
}

export interface DropboxAudioFile {
  id: string; // Dropbox file id
  name: string;
  path_lower?: string;
  path_display?: string;
  mimeType?: string;
  size?: number;
  metadata?: TrackMetadata;
}

function isAudioEntry(entry: any): boolean {
  const name = (entry?.name || '').toLowerCase();
  return name.endsWith('.mp3') || name.endsWith('.aac') || name.endsWith('.m4a') || name.endsWith('.ogg') || name.endsWith('.wav');
}

const propertyTemplateEnv = process.env.DROPBOX_PROPERTY_TEMPLATE_IDS || process.env.DROPBOX_PROPERTY_TEMPLATE_ID;
const propertyTemplateIds = propertyTemplateEnv
  ? propertyTemplateEnv
      .split(',')
      .map(id => id.trim())
      .filter(Boolean)
  : [];

function buildPropertyLookup() {
  if (!propertyTemplateIds.length) {
    return undefined;
  }
  return {
    '.tag': 'filter_some',
    filter_some: propertyTemplateIds,
  } as const;
}

function extractMetadata(entry: any): TrackMetadata | undefined {
  const metadataFields = new Map<string, string>();
  const propertyGroups = entry?.property_groups ?? [];
  propertyGroups.forEach((group: any) => {
    if (group?.fields && Array.isArray(group.fields)) {
      group.fields.forEach((field: any) => {
        if (field?.name && typeof field.value === 'string') {
          const base = String(field.name).toLowerCase();
          metadataFields.set(base, field.value);
          metadataFields.set(base.replace(/\s+/g, '_'), field.value);
          metadataFields.set(base.replace(/\s+/g, ''), field.value);
        }
      });
    }
  });

  const getField = (...keys: string[]) => {
    for (const key of keys) {
      const normalized = key.toLowerCase();
      if (metadataFields.has(normalized)) {
        return metadataFields.get(normalized);
      }
    }
    return undefined;
  };

  const metadata: TrackMetadata = {
    album: getField('album'),
    artist: getField('artist', 'composer', 'creator'),
    description: getField('description', 'notes'),
    genre: getField('genre'),
    mood: getField('mood'),
    artworkPath: getField('artwork_path', 'cover_path'),
    artworkUrl: getField('artwork_url', 'cover_url'),
  };

  const mediaInfo = entry?.media_info;
  if (mediaInfo?.metadata?.['.tag'] === 'audio') {
    const duration = mediaInfo.metadata?.audio?.duration;
    if (typeof duration === 'number') {
      metadata.durationMs = duration;
    }
  }

  if (metadataFields.size === 0 && metadata.durationMs === undefined) {
    return undefined;
  }

  return metadata;
}

export async function listAudioFiles(): Promise<DropboxAudioFile[]> {
  const token = getAccessToken();
  if (!token) throw new Error('Dropbox access token not configured');
  try {
    const dbx = createClient(token);
    const listArgs: any = {
      path: baseFolder,
      recursive: false,
      include_media_info: true,
    };

    const propertyLookup = buildPropertyLookup();
    if (propertyLookup) {
      listArgs.include_property_groups = propertyLookup;
    }

    let response = await dbx.filesListFolder(listArgs);
    const entries: any[] = [...response.result.entries];

    while (response.result.has_more) {
      response = await dbx.filesListFolderContinue({ cursor: response.result.cursor });
      entries.push(...response.result.entries);
    }

    const audioEntries = entries.filter((e: any) => e['.tag'] === 'file' && isAudioEntry(e));
    return audioEntries.map((entry: any) => ({
      id: entry.id,
      name: entry.name,
      path_lower: entry.path_lower,
      path_display: entry.path_display,
      size: entry.size,
      metadata: extractMetadata(entry),
    }));
  } catch (err: any) {
    console.error('Dropbox list error', err);
    throw err;
  }
}

export async function uploadAudioFile(fileName: string, contents: Buffer): Promise<DropboxAudioFile> {
  const token = getAccessToken();
  if (!token) throw new Error('Dropbox access token not configured');

  const sanitizedFolder = baseFolder === '/' ? '' : baseFolder.replace(/\/$/, '');
  const folderWithLeadingSlash = sanitizedFolder ? `/${sanitizedFolder}` : '';
  const rawPath = `${folderWithLeadingSlash}/${fileName}`;
  const normalizedPath = rawPath.replace(/\/{2,}/g, '/');

  const pathWithLeadingSlash = normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`;

  const dbx = createClient(token);

  const uploadResult = await dbx.filesUpload({
    path: pathWithLeadingSlash,
    contents,
    mode: { '.tag': 'add' },
    autorename: true,
    mute: true,
  });

  const entry: any = uploadResult.result;

  return {
    id: entry.id,
    name: entry.name,
    path_lower: entry.path_lower,
    path_display: entry.path_display,
    size: entry.size,
    metadata: extractMetadata(entry),
  };
}

export async function deleteAudioFile(path: string): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error('Dropbox access token not configured');

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const dbx = createClient(token);

  await dbx.filesDeleteV2({ path: normalizedPath });
}

// Stream via server proxy: call Dropbox content endpoint and pipe response with Range support
export async function streamFile(req: Request, res: Response): Promise<void> {
  const token = getAccessToken();
  if (!token) {
    res.status(500).json({ error: 'Dropbox access token not configured' });
    return;
  }
  const filePathParam = typeof req.query.path === 'string' ? req.query.path : undefined;
  const fileIdParam = req.params.fileId; // legacy support
  const filePath = filePathParam || fileIdParam;

  console.debug('Dropbox stream request', {
    query: req.query,
    filePathParam,
    fileIdParam,
    filePath,
  });

  if (!filePath) {
    res.status(400).json({ error: 'file path required' });
    return;
  }

  // Dropbox content-download endpoint requires the file path in Dropbox-API-Arg header.
  // We'll use files/download via dbx.filesDownload to retrieve a temporary link-less content stream.
  // The SDK filesDownload returns a Blob/ArrayBuffer, which is not ideal for large streaming.
  // Instead, we hit the raw content endpoint so we can forward Range headers.

  const range = req.headers.range as string | undefined;

  const normalizedPath = filePath.startsWith('/') ? filePath : `${baseFolder.replace(/\/$/, '')}/${filePath}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    'Dropbox-API-Arg': JSON.stringify({ path: normalizedPath }),
  };
  if (range) headers['Range'] = range;

  const contentUrl = 'https://content.dropboxapi.com/2/files/download';
  const fetchImpl = (globalThis as any).fetch ?? crossFetch;

  const response = await fetchImpl(contentUrl, { method: 'POST', headers });

  if (!response.ok) {
    const text = await response.text();
    console.error('Dropbox stream error', response.status, text);
    res.status(response.status).end(text);
    return;
  }

  // Forward headers relevant for streaming
  const contentType = response.headers.get('content-type') || 'application/octet-stream';
  const contentLength = response.headers.get('content-length');
  const acceptRanges = response.headers.get('accept-ranges');
  const contentRange = response.headers.get('content-range');

  if (contentLength) res.setHeader('Content-Length', contentLength);
  if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
  if (contentRange) res.setHeader('Content-Range', contentRange);
  res.setHeader('Content-Type', contentType);

  // Status code 206 for partial content when Range is present
  if (range && contentRange) {
    res.status(206);
  }

  // Pipe body to response without buffering whole file
  const body = response.body; // Node.js readable stream when using node-fetch
  if (body && typeof body.pipe === 'function') {
    body.pipe(res);
  } else {
    // Fallback: read chunks and write
    for await (const chunk of body as any) {
      res.write(chunk);
    }
    res.end();
  }
}
