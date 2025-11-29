import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from 'react';
import Library from './Library';
import Player from './Player';
const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
const SESSION_STORAGE_KEY = 'soundbox:user-sessions';
const prettifyName = (name) => name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
const App = () => {
    const [files, setFiles] = useState([]);
    const [users, setUsers] = useState([]);
    const [selectedUserId, setSelectedUserId] = useState(null);
    const [userSessions, setUserSessions] = useState(() => {
        if (typeof window === 'undefined') {
            return {};
        }
        try {
            const stored = window.localStorage.getItem(SESSION_STORAGE_KEY);
            if (!stored) {
                return {};
            }
            const parsed = JSON.parse(stored);
            if (parsed && typeof parsed === 'object') {
                return parsed;
            }
        }
        catch (error) {
            console.warn('Failed to parse stored listener sessions', error);
        }
        return {};
    });
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [userError, setUserError] = useState(null);
    const [search, setSearch] = useState('');
    useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }
        try {
            window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(userSessions));
        }
        catch (err) {
            console.warn('Failed to persist listener sessions', err);
        }
    }, [userSessions]);
    useEffect(() => {
        const fetchFiles = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`${API_BASE_URL}/api/drive/list`);
                if (!response.ok) {
                    throw new Error(`Request failed with status ${response.status}`);
                }
                const data = await response.json();
                const rawFiles = Array.isArray(data.files) ? data.files : [];
                const normalizedFiles = rawFiles.map(file => {
                    if (!file.metadata) {
                        return file;
                    }
                    const artworkUrl = file.metadata.artworkUrl ??
                        (file.metadata.artworkPath
                            ? `${API_BASE_URL}/api/stream?path=${encodeURIComponent(file.metadata.artworkPath)}`
                            : undefined);
                    if (artworkUrl && artworkUrl !== file.metadata.artworkUrl) {
                        return {
                            ...file,
                            metadata: {
                                ...file.metadata,
                                artworkUrl,
                            },
                        };
                    }
                    return file;
                });
                setFiles(normalizedFiles);
            }
            catch (err) {
                console.error('Failed to load Dropbox library', err);
                setError('Unable to load your Dropbox library right now. Please check your token and try again.');
            }
            finally {
                setIsLoading(false);
            }
        };
        const fetchUsers = async () => {
            try {
                const response = await fetch(`${API_BASE_URL}/api/users`);
                const payload = await response.json().catch(() => ({}));
                if (!response.ok) {
                    throw new Error(payload?.error || `Request failed with status ${response.status}`);
                }
                const list = Array.isArray(payload.users) ? payload.users : [];
                setUsers(list);
                setUserError(null);
                if (list.length) {
                    setSelectedUserId(prev => {
                        if (prev && list.some(user => user.id === prev)) {
                            return prev;
                        }
                        return list[0].id;
                    });
                }
                else {
                    setSelectedUserId(null);
                }
            }
            catch (err) {
                console.error('Failed to load users', err);
                setUserError('Unable to load listener profiles. Try refreshing.');
            }
        };
        fetchFiles();
        fetchUsers();
    }, [API_BASE_URL]);
    const setCurrentTrackForUser = useCallback((userId, trackId) => {
        setUserSessions(prev => ({
            ...prev,
            [userId]: { currentTrackId: trackId },
        }));
    }, []);
    const currentTrackId = selectedUserId ? userSessions[selectedUserId]?.currentTrackId ?? null : null;
    const handlePlay = (file) => {
        if (selectedUserId) {
            setCurrentTrackForUser(selectedUserId, file.id);
        }
        else if (users.length) {
            const fallbackUser = users[0];
            setSelectedUserId(fallbackUser.id);
            setCurrentTrackForUser(fallbackUser.id, file.id);
        }
    };
    const filteredFiles = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) {
            return files;
        }
        return files.filter(file => file.name.toLowerCase().includes(term));
    }, [files, search]);
    const orderedFiles = useMemo(() => filteredFiles.slice().sort((a, b) => a.name.localeCompare(b.name)), [filteredFiles]);
    const currentTrack = useMemo(() => {
        if (!currentTrackId) {
            return null;
        }
        return orderedFiles.find(file => file.id === currentTrackId) ?? null;
    }, [orderedFiles, currentTrackId]);
    useEffect(() => {
        if (!selectedUserId) {
            return;
        }
        const activeTrackId = userSessions[selectedUserId]?.currentTrackId ?? null;
        if (activeTrackId && !orderedFiles.some(file => file.id === activeTrackId)) {
            setCurrentTrackForUser(selectedUserId, orderedFiles[0]?.id ?? null);
        }
    }, [orderedFiles, selectedUserId, userSessions, setCurrentTrackForUser]);
    useEffect(() => {
        if (!selectedUserId) {
            return;
        }
        if (!(selectedUserId in userSessions)) {
            setCurrentTrackForUser(selectedUserId, orderedFiles[0]?.id ?? null);
        }
    }, [orderedFiles, selectedUserId, userSessions, setCurrentTrackForUser]);
    const activeTrackId = currentTrack?.id ?? null;
    const hasMultipleTracks = orderedFiles.length > 1;
    const goToNextTrack = useCallback(() => {
        if (!orderedFiles.length || !selectedUserId) {
            return;
        }
        const activeTrackId = userSessions[selectedUserId]?.currentTrackId ?? null;
        const index = activeTrackId ? orderedFiles.findIndex(file => file.id === activeTrackId) : -1;
        const nextIndex = index === -1 ? 0 : (index + 1) % orderedFiles.length;
        setCurrentTrackForUser(selectedUserId, orderedFiles[nextIndex].id);
    }, [orderedFiles, selectedUserId, userSessions, setCurrentTrackForUser]);
    const goToPreviousTrack = useCallback(() => {
        if (!orderedFiles.length || !selectedUserId) {
            return;
        }
        const activeTrackId = userSessions[selectedUserId]?.currentTrackId ?? null;
        const index = activeTrackId ? orderedFiles.findIndex(file => file.id === activeTrackId) : -1;
        const prevIndex = index === -1 ? 0 : (index - 1 + orderedFiles.length) % orderedFiles.length;
        setCurrentTrackForUser(selectedUserId, orderedFiles[prevIndex].id);
    }, [orderedFiles, selectedUserId, userSessions, setCurrentTrackForUser]);
    const upcomingTrack = useMemo(() => {
        if (!currentTrackId || !hasMultipleTracks) {
            return null;
        }
        const index = orderedFiles.findIndex(file => file.id === currentTrackId);
        if (index === -1) {
            return null;
        }
        const nextIndex = (index + 1) % orderedFiles.length;
        if (nextIndex === index) {
            return null;
        }
        return orderedFiles[nextIndex];
    }, [currentTrackId, hasMultipleTracks, orderedFiles]);
    const handleUserChange = (event) => {
        const value = event.target.value;
        setSelectedUserId(value || null);
    };
    const handleAddUser = async () => {
        const displayName = window.prompt('Name your new listener profile');
        if (!displayName) {
            return;
        }
        try {
            const response = await fetch(`${API_BASE_URL}/api/users`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ displayName }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(payload?.error || `Request failed with status ${response.status}`);
            }
            if (!payload?.user) {
                throw new Error('Server returned an unexpected response.');
            }
            const user = payload.user;
            setUsers(prev => [...prev, user]);
            setUserError(null);
            setSelectedUserId(user.id);
            setCurrentTrackForUser(user.id, orderedFiles[0]?.id ?? null);
        }
        catch (err) {
            console.error('Failed to add user', err);
            setUserError(err?.message ?? 'Unable to add listener right now.');
        }
    };
    const activeUser = useMemo(() => users.find(user => user.id === selectedUserId) ?? null, [users, selectedUserId]);
    const activeUserName = activeUser?.displayName ?? 'Guest Listener';
    const activeUserInitials = useMemo(() => {
        const symbols = activeUserName.match(/\b\w/g) ?? [];
        const computed = symbols.join('').slice(0, 2).toUpperCase();
        return computed || 'DJ';
    }, [activeUserName]);
    const heroTrack = currentTrack ?? orderedFiles[0] ?? null;
    const heroArtwork = heroTrack?.metadata?.artworkUrl;
    const heroDetails = [heroTrack?.metadata?.artist, heroTrack?.metadata?.album]
        .filter(Boolean)
        .join(' • ');
    return (_jsxs("div", { className: "app-shell", children: [_jsxs("div", { className: "app-shell__main", children: [_jsxs("aside", { className: "sidebar", children: [_jsxs("div", { className: "sidebar__logo", "aria-label": "Soundbox", children: ["sound", _jsx("span", { className: "sidebar__logo-dot", children: "\u2022" }), "box"] }), _jsxs("nav", { className: "sidebar__nav", "aria-label": "Primary", children: [_jsx("button", { type: "button", className: "sidebar__nav-item is-active", children: "Home" }), _jsx("button", { type: "button", className: "sidebar__nav-item", children: "Browse" }), _jsx("button", { type: "button", className: "sidebar__nav-item", children: "Library" }), _jsx("button", { type: "button", className: "sidebar__nav-item", children: "Favorites" })] }), _jsx("div", { className: "sidebar__footer", children: "Connected to Dropbox" })] }), _jsxs("main", { className: "main-content", children: [_jsxs("header", { className: "main-content__header", children: [_jsxs("div", { className: "hero-card", role: "region", "aria-label": "Featured playlist", children: [heroArtwork ? (_jsx("img", { className: "hero-card__artwork", src: heroArtwork, alt: `${heroTrack?.name} cover art` })) : (_jsx("div", { className: "hero-card__placeholder", "aria-hidden": true, children: heroTrack?.name ? heroTrack.name.charAt(0).toUpperCase() : '♪' })), _jsxs("div", { className: "hero-card__meta", children: [_jsx("span", { className: "hero-card__type", children: "Playlist" }), _jsx("h1", { children: heroTrack ? prettifyName(heroTrack.name) : 'Good vibes only' }), _jsx("p", { children: heroTrack?.metadata?.description || 'Select a track to start listening.' }), heroDetails && _jsx("span", { className: "hero-card__details", children: heroDetails })] })] }), _jsxs("div", { className: "profile-switcher", children: [_jsxs("div", { className: "profile-chip profile-chip--interactive", children: [_jsx("span", { className: "profile-chip__initials", children: activeUserInitials }), _jsxs("select", { className: "profile-chip__select", value: selectedUserId ?? '', onChange: handleUserChange, "aria-label": "Select listener profile", disabled: users.length === 0, children: [users.length === 0 ? _jsx("option", { value: "", children: "No listeners" }) : null, users.map(user => (_jsx("option", { value: user.id, children: user.displayName }, user.id)))] })] }), _jsx("button", { type: "button", className: "profile-switcher__add", onClick: handleAddUser, children: "+ Add listener" }), userError && (_jsx("span", { className: "profile-switcher__error", role: "alert", children: userError }))] })] }), _jsx("section", { className: "search-bar", "aria-label": "Search library", children: _jsx("input", { type: "search", placeholder: "Search your music", value: search, onChange: event => setSearch(event.target.value) }) }), _jsx("section", { className: "library-section", "aria-live": "polite", children: error ? (_jsx("div", { className: "notice notice--error", children: error })) : (_jsx(Library, { files: orderedFiles, onPlay: handlePlay, isLoading: isLoading, activeTrackId: activeTrackId })) })] })] }), _jsx(Player, { currentTrack: currentTrack, queue: orderedFiles, onNext: goToNextTrack, onPrevious: goToPreviousTrack, hasNext: hasMultipleTracks, hasPrevious: hasMultipleTracks, upcomingTrack: upcomingTrack, activeUserName: activeUserName })] }));
};
export default App;
