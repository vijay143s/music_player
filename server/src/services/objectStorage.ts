import fs from 'fs';
import path from 'path';
import type { Request, Response } from 'express';
import * as common from 'oci-common';
import * as objectStorage from 'oci-objectstorage';
import { Readable } from 'stream';

type AuthenticationProvider = common.SimpleAuthenticationDetailsProvider;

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

export interface StorageAudioFile {
  id: string;
  name: string;
  path_lower?: string;
  path_display?: string;
  mimeType?: string;
  size?: number;
  metadata?: TrackMetadata;
}

const requiredEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`${key} is not configured`);
  }
  return value;
};

const getOptionalEnv = (key: string): string | undefined => {
  const value = process.env[key];
  if (value && value.trim().length) {
    return value.trim();
  }
  return undefined;
};

const namespaceName = () => requiredEnv('OCI_BUCKET_NAMESPACE');
const bucketName = () => requiredEnv('OCI_BUCKET_NAME');

const objectPrefix = () => {
  const prefix = getOptionalEnv('OCI_OBJECT_PREFIX') ?? '';
  return prefix.replace(/^\/+/, '').replace(/\/+$/, '');
};

const stripLeadingSlash = (value: string) => value.replace(/^\/+/, '');

const ensurePrefixed = (name: string): string => {
  const prefix = objectPrefix();
  const cleaned = stripLeadingSlash(name);
  if (!prefix) {
    return cleaned;
  }
  const normalizedPrefix = `${prefix}/`;
  if (cleaned === prefix || cleaned.startsWith(normalizedPrefix)) {
    return cleaned;
  }
  return `${prefix}/${cleaned}`.replace(/\/+/g, '/');
};

const readPrivateKey = (): string => {
  if (process.env.OCI_PRIVATE_KEY_PEM) {
    return process.env.OCI_PRIVATE_KEY_PEM;
  }
  const keyPath = getOptionalEnv('OCI_PRIVATE_KEY_PATH');
  if (!keyPath) {
    throw new Error('OCI_PRIVATE_KEY_PEM or OCI_PRIVATE_KEY_PATH must be set');
  }
  const resolved = path.isAbsolute(keyPath) ? keyPath : path.join(process.cwd(), keyPath);
  return fs.readFileSync(resolved, 'utf8');
};

let cachedProvider: AuthenticationProvider | null = null;
let cachedClient: objectStorage.ObjectStorageClient | null = null;

const getAuthProvider = (): AuthenticationProvider => {
  if (cachedProvider) {
    return cachedProvider;
  }
  const tenancyOcid = requiredEnv('OCI_TENANCY_OCID');
  const userOcid = requiredEnv('OCI_USER_OCID');
  const fingerprint = requiredEnv('OCI_FINGERPRINT');
  const privateKey = readPrivateKey();

  cachedProvider = new common.SimpleAuthenticationDetailsProvider(
    tenancyOcid,
    userOcid,
    fingerprint,
    privateKey,
    null
  );
  return cachedProvider;
};

const getClient = (): objectStorage.ObjectStorageClient => {
  if (cachedClient) {
    return cachedClient;
  }
  const provider = getAuthProvider();
  const regionId = requiredEnv('OCI_REGION');
  const client = new objectStorage.ObjectStorageClient({ authenticationDetailsProvider: provider });
  client.regionId = regionId;
  cachedClient = client;
  return cachedClient;
};

const isAudioEntry = (name: string): boolean => {
  const lower = name.toLowerCase();
  return ['.mp3', '.aac', '.m4a', '.ogg', '.wav'].some(ext => lower.endsWith(ext));
};

const buildObjectName = (fileName: string): string => ensurePrefixed(fileName);

const normalizeObjectPath = (objectName: string): string => `/${stripLeadingSlash(objectName)}`;

const toAudioFile = (objectName: string, size?: number): StorageAudioFile => ({
  id: objectName,
  name: path.posix.basename(objectName),
  path_lower: objectName,
  path_display: normalizeObjectPath(objectName),
  size,
});

const parseRangeHeader = (header?: string): common.Range | undefined => {
  if (!header) {
    return undefined;
  }
  const match = header.match(/bytes=(\d*)-(\d*)/i);
  if (!match) {
    return undefined;
  }
  const start = match[1] ? Number(match[1]) : null;
  const end = match[2] ? Number(match[2]) : null;
  return new common.Range(start, end, null);
};

const formatContentRange = (range?: common.Range): string | undefined => {
  if (!range) {
    return undefined;
  }
  const start = range.startByte ?? 0;
  const end = range.endByte ?? (range.contentLength ? range.contentLength - 1 : undefined);
  if (end === undefined) {
    return undefined;
  }
  const total = range.contentLength ?? '*';
  return `bytes ${start}-${end}/${total}`;
};

const ensureConfigured = () => {
  namespaceName();
  bucketName();
  getAuthProvider();
};

export async function listAudioFiles(): Promise<StorageAudioFile[]> {
  ensureConfigured();
  const client = getClient();
  const prefix = objectPrefix();
  const objects: objectStorage.models.ObjectSummary[] = [];
  let nextStartWith: string | undefined;

  do {
    const response = await client.listObjects({
      namespaceName: namespaceName(),
      bucketName: bucketName(),
      prefix: prefix ? `${prefix}/` : undefined,
      startAfter: nextStartWith,
      fields: 'name,size,timeCreated',
    });
    const collection = response.listObjects;
    const batch = collection?.objects ?? [];
    objects.push(...batch);
    nextStartWith = collection?.nextStartWith;
  } while (nextStartWith);

  return objects
    .filter(obj => obj.name && isAudioEntry(obj.name))
    .map(obj => toAudioFile(obj.name as string, obj.size));
}

export async function uploadAudioFile(fileName: string, contents: Buffer): Promise<StorageAudioFile> {
  ensureConfigured();
  const client = getClient();
  const objectName = buildObjectName(fileName);

  await client.putObject({
    namespaceName: namespaceName(),
    bucketName: bucketName(),
    objectName,
    putObjectBody: contents,
    contentLength: contents.byteLength,
  });

  return toAudioFile(objectName, contents.byteLength);
}

export async function deleteAudioFile(objectPath: string): Promise<void> {
  ensureConfigured();
  const client = getClient();
  const normalized = ensurePrefixed(objectPath);

  await client.deleteObject({
    namespaceName: namespaceName(),
    bucketName: bucketName(),
    objectName: normalized,
  });
}

export async function streamFile(req: Request, res: Response): Promise<void> {
  ensureConfigured();
  const client = getClient();
  const filePathParam = typeof req.query.path === 'string' ? req.query.path : undefined;
  const legacyId = req.params.fileId;
  const filePath = filePathParam || legacyId;

  if (!filePath) {
    res.status(400).json({ error: 'file path required' });
    return;
  }

  const objectName = ensurePrefixed(filePath);
  const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;
  const parsedRange = parseRangeHeader(rangeHeader);

  try {
    const response = await client.getObject({
      namespaceName: namespaceName(),
      bucketName: bucketName(),
      objectName,
      range: parsedRange,
    });

    if (response.contentLength !== undefined) {
      res.setHeader('Content-Length', response.contentLength.toString());
    }
    if (response.contentType) {
      res.setHeader('Content-Type', response.contentType);
    }
    const contentRange = formatContentRange(response.contentRange);
    if (contentRange) {
      res.setHeader('Content-Range', contentRange);
    }
    res.setHeader('Accept-Ranges', 'bytes');

    res.status(rangeHeader ? 206 : 200);

    const body = response.value as Readable;
    if (body && typeof body.pipe === 'function') {
      body.pipe(res);
    } else {
      res.status(500).end('Unable to stream object');
    }
  } catch (err: any) {
    console.error('OCI stream error', err);
    const status = err?.statusCode ?? 500;
    res.status(status).json({ error: err?.message || 'Streaming failed' });
  }
}
