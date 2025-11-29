export interface TrackMeta {
  id: string;            // internal track id
  driveFileId: string;   // Google Drive file ID
  title: string;
  mimeType: string;
  durationSeconds?: number;
}

export interface PlaylistMeta {
  id: string;
  name: string;
  trackIds: string[];
}

export interface UserMeta {
  id: string;
  email: string;
  displayName?: string;
}
