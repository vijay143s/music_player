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

export interface AudioFile {
  id: string;
  name: string;
  path_lower?: string;
  path_display?: string;
  size?: number;
  metadata?: TrackMetadata;
}

export interface UserProfile {
  id: string;
  displayName: string;
  favoriteGenres?: string[];
}
