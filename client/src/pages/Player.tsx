import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AudioFile } from '../types';

interface Props {
  currentTrack: AudioFile | null;
  queue: AudioFile[];
  onNext: () => void;
  onPrevious: () => void;
  hasNext: boolean;
  hasPrevious: boolean;
  upcomingTrack: AudioFile | null;
  activeUserName: string;
}

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

const cleanTitle = (name: string) => name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds)) {
    return '0:00';
  }
  const wholeSeconds = Math.floor(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  const remaining = wholeSeconds % 60;
  return `${minutes}:${remaining.toString().padStart(2, '0')}`;
};

const Player: React.FC<Props> = ({
  currentTrack,
  queue,
  onNext,
  onPrevious,
  hasNext,
  hasPrevious,
  upcomingTrack,
  activeUserName,
}) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleTimeUpdate = () => setProgress(audio.currentTime);
    const handleLoadedMetadata = () => setDuration(audio.duration || 0);
    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      onNext();
    };

    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [onNext]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    if (!currentTrack) {
      audio.pause();
      audio.removeAttribute('src');
      setIsPlaying(false);
      setProgress(0);
      setDuration(0);
      return;
    }

    const trackPath = currentTrack.path_lower ?? currentTrack.id;
    const streamUrl = `${API_BASE_URL}/api/stream?path=${encodeURIComponent(trackPath)}`;

    const playTrack = async () => {
      audio.pause();
      setProgress(0);
      audio.src = streamUrl;
      audio.load();
      try {
        await audio.play();
      } catch (error) {
        console.error('Playback error', error);
      }
    };

    playTrack();
  }, [currentTrack, API_BASE_URL]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) {
      return;
    }

    if (isPlaying) {
      audio.pause();
    } else {
      try {
        await audio.play();
      } catch (error) {
        console.error('Playback error', error);
      }
    }
  };

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    const value = Number(event.target.value);
    audio.currentTime = value;
    setProgress(value);
  };

  const trackInitial = useMemo(() => {
    if (!currentTrack?.name) {
      return '♪';
    }
    return currentTrack.name.trim().charAt(0).toUpperCase() || '♪';
  }, [currentTrack]);

  const artworkSource = currentTrack?.metadata?.artworkUrl ?? null;

  const subtitleParts = useMemo(() => {
    if (!currentTrack?.metadata) {
  return ['Streaming from cloud storage'];
    }
    const parts = [currentTrack.metadata.artist, currentTrack.metadata.album, currentTrack.metadata.genre].filter(
      Boolean
    ) as string[];
  return parts.length ? parts : ['Streaming from cloud storage'];
  }, [currentTrack]);

  const detailParts = useMemo(() => {
    if (!currentTrack?.metadata) {
      return [];
    }
    const durationLabel = currentTrack.metadata.durationMs
      ? formatTime(Math.round(currentTrack.metadata.durationMs / 1000))
      : undefined;
    return [currentTrack.metadata.mood, durationLabel].filter(Boolean) as string[];
  }, [currentTrack]);

  const queueLabel = useMemo(() => {
    if (!queue.length) {
      return 'Queue is empty';
    }
    if (!currentTrack) {
      return `${queue.length} tracks in queue`;
    }
    const index = queue.findIndex(item => item.id === currentTrack.id);
    return index === -1 ? `${queue.length} tracks in queue` : `${index + 1} of ${queue.length}`;
  }, [queue, currentTrack]);

  return (
    <footer className="player" aria-live="polite">
      <div className="player__now">
        <div className="player__artwork" aria-hidden>
          {artworkSource ? <img src={artworkSource} alt="" /> : trackInitial}
        </div>
        <div className="player__meta">
          <div className="player__title">{currentTrack ? cleanTitle(currentTrack.name) : 'Nothing playing'}</div>
          <div className="player__subtitle">
            {currentTrack ? subtitleParts.join(' • ') : 'Choose a track to begin'}
          </div>
          {detailParts.length > 0 && (
            <div className="player__meta-details">{detailParts.join(' • ')}</div>
          )}
        </div>
      </div>

      <div className="player__controls">
        <div className="player__buttons">
          <button
            type="button"
            className="player__button"
            onClick={onPrevious}
            disabled={!hasPrevious || !queue.length}
            title="Previous track"
            aria-label="Previous track"
          >
            ⏮
          </button>
          <button
            type="button"
            className="player__button player__button--primary"
            onClick={togglePlay}
            disabled={!currentTrack}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? '⏸' : '▶️'}
          </button>
          <button
            type="button"
            className="player__button"
            onClick={onNext}
            disabled={!hasNext || !queue.length}
            title="Next track"
            aria-label="Next track"
          >
            ⏭
          </button>
        </div>

        <div className="player__timeline">
          <span className="player__time">{formatTime(progress)}</span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Number.isFinite(progress) ? progress : 0}
            onChange={handleSeek}
            disabled={!currentTrack || !Number.isFinite(duration)}
            aria-label="Track position"
          />
          <span className="player__time">{formatTime(duration)}</span>
        </div>
      </div>

      <div className="player__extra">
        <div className="player__queue">
          {upcomingTrack ? (
            <span>
              Up next: <strong>{cleanTitle(upcomingTrack.name)}</strong>
            </span>
          ) : (
            <span>{queueLabel}</span>
          )}
        </div>
          <div className="player__listener">
            Listening as <strong>{activeUserName}</strong>
          </div>
          <span className="player__badge">Beta</span>
      </div>

      <audio ref={audioRef} hidden>
        Your browser does not support the audio element.
      </audio>
    </footer>
  );
};

export default Player;
