import React, { useMemo } from 'react';
import type { AudioFile } from '../types';

interface Props {
  files: AudioFile[];
  onPlay: (file: AudioFile) => void;
  isLoading: boolean;
  activeTrackId: string | null;
}

const formatFileSize = (bytes?: number) => {
  if (!bytes) {
    return 'Unknown size';
  }
  const megabytes = bytes / (1024 * 1024);
  return `${megabytes.toFixed(megabytes < 10 ? 2 : 1)} MB`;
};

const formatDuration = (durationMs?: number) => {
  if (!durationMs) {
    return undefined;
  }
  const totalSeconds = Math.round(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

const cleanName = (name: string) => name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');

const Library: React.FC<Props> = ({ files, onPlay, isLoading, activeTrackId }) => {
  const placeholderRows = useMemo(() => Array.from({ length: 6 }), []);

  if (isLoading) {
    return (
      <div className="library">
        <div className="library__header">
          <div>
            <h2>Your Library</h2>
            <p>Warming up the turntables…</p>
          </div>
        </div>
        <div className="library__list">
          {placeholderRows.map((_, index) => (
            <div key={index} className="library__row library__row--skeleton" aria-hidden>
              <div className="library__index" />
              <div className="library__artwork library__artwork--skeleton" />
              <div className="library__meta">
                <div className="library__title library__title--skeleton" />
                <div className="library__subtitle library__subtitle--skeleton" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!files.length) {
    return (
      <div className="library">
        <div className="library__header">
          <div>
            <h2>Your Library</h2>
            <p>No tracks found. Drop some beats into your Dropbox folder.</p>
          </div>
        </div>
        <div className="library__empty" role="status">
          <p>
            Once your tracks are uploaded, they will appear here automatically. Try refreshing if
            you have just added new files.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="library">
      <div className="library__header">
        <div>
          <h2>Your Library</h2>
          <p>{files.length} {files.length === 1 ? 'track' : 'tracks'} ready to play</p>
        </div>
        <button
          type="button"
          className="library__shuffle"
          onClick={() => {
            if (!files.length) return;
            const randomIndex = Math.floor(Math.random() * files.length);
            onPlay(files[randomIndex]);
          }}
        >
          Shuffle Play
        </button>
      </div>

      <div className="library__list" role="list">
        {files.map((file, index) => {
          const isActive = activeTrackId === file.id;
          const displayName = cleanName(file.name);
          const accent = displayName.charAt(0).toUpperCase() || '♪';

          return (
            <button
              key={file.id}
              type="button"
              className={`library__row${isActive ? ' is-active' : ''}`}
              onClick={() => onPlay(file)}
              role="listitem"
            >
              <span className="library__index">{index + 1}</span>
              <span className="library__artwork" aria-hidden>
                {file.metadata?.artworkUrl ? (
                  <img src={file.metadata.artworkUrl} alt="" />
                ) : (
                  accent
                )}
              </span>
              <span className="library__meta">
                <span className="library__title">{displayName}</span>
                <span className="library__subtitle" title={file.metadata?.description ?? undefined}>
                  {[file.metadata?.artist, file.metadata?.album, formatDuration(file.metadata?.durationMs)]
                    .filter(Boolean)
                    .join(' • ') || file.path_display || file.path_lower || 'Dropbox audio'}
                </span>
                {file.metadata?.description && (
                  <span className="library__description">{file.metadata.description}</span>
                )}
              </span>
              <span className="library__action" aria-hidden>
                {isActive ? 'Playing' : 'Play'}
              </span>
              <span className="library__meta-muted">{formatFileSize(file.size)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default Library;
