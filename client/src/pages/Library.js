import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo } from 'react';
const formatFileSize = (bytes) => {
    if (!bytes) {
        return 'Unknown size';
    }
    const megabytes = bytes / (1024 * 1024);
    return `${megabytes.toFixed(megabytes < 10 ? 2 : 1)} MB`;
};
const formatDuration = (durationMs) => {
    if (!durationMs) {
        return undefined;
    }
    const totalSeconds = Math.round(durationMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};
const cleanName = (name) => name
    .replace(/\.[^/.]+$/, '')
    .replace(/[0-9]+/g, '')
    .replace(/[^a-zA-Z\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Track';
const Library = ({ files, onPlay, onDelete, totalSize, isLoading, activeTrackId }) => {
    const placeholderRows = useMemo(() => Array.from({ length: 6 }), []);
    const totalSizeLabel = typeof totalSize === 'number' && totalSize > 0 ? formatFileSize(totalSize) : null;
    if (isLoading) {
        return (_jsxs("div", { className: "library", children: [_jsx("div", { className: "library__header", children: _jsxs("div", { children: [_jsx("h2", { children: "Your Library" }), _jsx("p", { children: "Warming up the turntables\u2026" })] }) }), _jsx("div", { className: "library__list", children: placeholderRows.map((_, index) => (_jsxs("div", { className: "library__row library__row--skeleton", "aria-hidden": true, children: [_jsx("div", { className: "library__index" }), _jsx("div", { className: "library__artwork library__artwork--skeleton" }), _jsxs("div", { className: "library__meta", children: [_jsx("div", { className: "library__title library__title--skeleton" }), _jsx("div", { className: "library__subtitle library__subtitle--skeleton" })] })] }, index))) })] }));
    }
    if (!files.length) {
        return (_jsxs("div", { className: "library", children: [_jsx("div", { className: "library__header", children: _jsxs("div", { children: [_jsx("h2", { children: "Your Library" }), _jsx("p", { children: "No tracks found. Upload some beats to your Oracle Object Storage bucket." })] }) }), _jsx("div", { className: "library__empty", role: "status", children: _jsx("p", { children: "Once your tracks are uploaded, they will appear here automatically. Try refreshing if you have just added new files." }) })] }));
    }
    return (_jsxs("div", { className: "library", children: [_jsxs("div", { className: "library__header", children: [_jsxs("div", { children: [_jsx("h2", { children: "Your Library" }), _jsxs("p", { children: [files.length, " ", files.length === 1 ? 'track' : 'tracks', " ready to play", totalSizeLabel ? ` • ${totalSizeLabel} total` : ''] })] }), _jsx("button", { type: "button", className: "library__shuffle", onClick: () => {
                            if (!files.length)
                                return;
                            const randomIndex = Math.floor(Math.random() * files.length);
                            onPlay(files[randomIndex]);
                        }, children: "Shuffle Play" })] }), _jsx("div", { className: "library__list", role: "list", children: files.map((file, index) => {
                    const isActive = activeTrackId === file.id;
                    const displayName = cleanName(file.name);
                    const accent = displayName.charAt(0).toUpperCase() || '♪';
                    return (_jsxs("div", { className: `library__row${isActive ? ' is-active' : ''}`, role: "listitem", tabIndex: 0, onClick: () => onPlay(file), onKeyDown: event => {
                            if (event.key === 'Enter' || event.key === ' ' || event.key === 'Space' || event.key === 'Spacebar') {
                                event.preventDefault();
                                onPlay(file);
                            }
                        }, children: [_jsx("span", { className: "library__index", children: index + 1 }), _jsx("span", { className: "library__artwork", "aria-hidden": true, children: file.metadata?.artworkUrl ? (_jsx("img", { src: file.metadata.artworkUrl, alt: "" })) : (accent) }), _jsxs("span", { className: "library__meta", children: [_jsx("span", { className: "library__title", children: displayName }), _jsx("span", { className: "library__subtitle", title: file.metadata?.description ?? undefined, children: [file.metadata?.artist, file.metadata?.album, formatDuration(file.metadata?.durationMs)]
                                            .filter(Boolean)
                                            .join(' • ') || file.path_display || file.path_lower || 'Cloud audio' }), file.metadata?.description && (_jsx("span", { className: "library__description", children: file.metadata.description }))] }), _jsx("span", { className: "library__action", "aria-hidden": true, children: isActive ? 'Playing' : 'Play' }), _jsx("span", { className: "library__meta-muted", children: formatFileSize(file.size) }), _jsx("button", { type: "button", className: "library__delete", onClick: event => {
                                    event.stopPropagation();
                                    onDelete(file);
                                }, "aria-label": `Delete ${displayName}`, children: "Delete" })] }, file.id));
                }) })] }));
};
export default Library;
