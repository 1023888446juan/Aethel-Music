// FrontEnd/src/components/List.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "../styles/interfaces_navbar/list.css";

import FilterMenu from "./filter";
import playIcon from "../assets/img/reproductor_icons/play.png";
import pauseIcon from "../assets/img/reproductor_icons/pausa.png";
import { api } from "../services/api";

const PLAYLIST_TRACKS_STORAGE_KEY = "aethel_playlist_tracks_v1";
const PLAYBACK_STATE_STORAGE_KEY = "aethel_playback_state_v1";
const FAVORITES_STORAGE_KEY = "aethel_favorites_v1";
export const LIBRARY_PLAYBACK_ORDER_KEY = "aethel_library_playback_order_v1";
const FAVORITES_ALBUM = { id: "__favorites__", name: "Canciones favoritas", isFavorites: true };

function readPlaylistStorage() {
    try {
        const raw = localStorage.getItem(PLAYLIST_TRACKS_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
}

export function writePlaybackStorage(state) {
    try {
        localStorage.setItem(PLAYBACK_STATE_STORAGE_KEY, JSON.stringify(state));
        window.dispatchEvent(new CustomEvent("aethel:playback-updated", { detail: state }));
    } catch {
        // Ignorar errores de cuota
    }
}

export function readLibraryPlaybackOrder() {
    try {
        const raw = localStorage.getItem(LIBRARY_PLAYBACK_ORDER_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
}
export function readPlaybackStorage() {
    try {
        const raw = localStorage.getItem(PLAYBACK_STATE_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
        return null;
    }
}

function List({
    songs = [],
    onSongSelect,
    onTogglePause,
    onPlayCollection,
    activeTrackId = null,
    isPlaying = false,
    loading = false,
    error = ""
}) {
    const [persistedPlayback, setPersistedPlayback] = useState(() => readPlaybackStorage());
    const [selectedSongId, setSelectedSongId] = useState(
        () => activeTrackId ?? readPlaybackStorage()?.trackId ?? null
    );
    const [sortBy, setSortBy] = useState(() => {
        const savedOrder = readLibraryPlaybackOrder().sortBy;
        return savedOrder === "alphabetical" ? "alphabetical" : "recent";
    });
    const [sortDirection, setSortDirection] = useState(() =>
        readLibraryPlaybackOrder().sortDirection === "ascending" ? "ascending" : "descending"
    );
    const [isSortOpen, setIsSortOpen] = useState(false);
    const [availableAlbums, setAvailableAlbums] = useState([]);
    const [backendPlaylistTracks, setBackendPlaylistTracks] = useState({});
    const [favoriteTrackIds, setFavoriteTrackIds] = useState(() => {
        try {
            return new Set(JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "[]").map(String));
        } catch {
            return new Set();
        }
    });
    const [isAlbumPickerOpen, setIsAlbumPickerOpen] = useState(false);
    const [albumPickerLoading, setAlbumPickerLoading] = useState(false);
    const [albumPickerError, setAlbumPickerError] = useState("");
    const [playingAlbumId, setPlayingAlbumId] = useState(null);
    const [albumPickerPosition, setAlbumPickerPosition] = useState({ top: 0, left: 0 });
    const albumPickerRef = useRef(null);
    const albumPickerButtonRef = useRef(null);
    const albumPickerMenuRef = useRef(null);
    const albumRequestRef = useRef(0);
    const [collapsedSections, setCollapsedSections] = useState({});
    const [storedPlaylists, setStoredPlaylists] = useState(() => readPlaylistStorage());

    useEffect(() => {
        setSelectedSongId(activeTrackId ?? null);
    }, [activeTrackId]);

    useEffect(() => {
        const syncPlayback = (e) => {
            const next = e && "detail" in e ? e.detail : readPlaybackStorage();
            setPersistedPlayback(next ?? null);
            setSelectedSongId(next?.trackId ?? null);
        };

        const syncStorage = (e) => {
            setStoredPlaylists(readPlaylistStorage());
            if (!e?.key || e.key === PLAYBACK_STATE_STORAGE_KEY) {
                syncPlayback();
            }
        };

        window.addEventListener("storage", syncStorage);
        window.addEventListener("aethel:playlists-updated", syncStorage);
        window.addEventListener("aethel:playback-updated", syncPlayback);

        return () => {
            window.removeEventListener("storage", syncStorage);
            window.removeEventListener("aethel:playlists-updated", syncStorage);
            window.removeEventListener("aethel:playback-updated", syncPlayback);
        };
    }, []);

    useEffect(() => {
        const loadAvailableAlbums = async () => {
            const requestId = ++albumRequestRef.current;
            const hasSession = Boolean(
                localStorage.getItem("aethel_access_token") || localStorage.getItem("token")
            );
            if (!hasSession) {
                setFavoriteTrackIds(new Set());
                setAvailableAlbums([FAVORITES_ALBUM]);
                setBackendPlaylistTracks({});
                setAlbumPickerLoading(false);
                setAlbumPickerError("");
                return;
            }

            setAlbumPickerLoading(true);
            setAlbumPickerError("");
            try {
                const records = await api.playlists();
                if (requestId !== albumRequestRef.current) return;
                const albums = (Array.isArray(records) ? records : [])
                    .map((album) => ({
                        ...album,
                        id: album.id_playlist ?? album.id,
                        name: album.nombre ?? album.name ?? "Álbum sin nombre"
                    }))
                    .filter((album) => album.id != null)
                    .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
                setAvailableAlbums([FAVORITES_ALBUM, ...albums]);

                const playlistTrackResults = await Promise.all(albums.map(async (album) => {
                    try {
                        const tracks = await api.playlistTracks(album.id);
                        return [String(album.id), Array.isArray(tracks) ? tracks : []];
                    } catch {
                        return null;
                    }
                }));
                if (requestId !== albumRequestRef.current) return;
                setBackendPlaylistTracks(Object.fromEntries(playlistTrackResults.filter(Boolean)));
            } catch {
                if (requestId === albumRequestRef.current) {
                    setAvailableAlbums([FAVORITES_ALBUM]);
                    setAlbumPickerError("No se pudieron cargar tus álbumes.");
                }
            }

            try {
                const records = await api.favorites();
                if (requestId !== albumRequestRef.current || !Array.isArray(records)) return;
                const ids = new Set(records.map((record) =>
                    record.fk_id_pista ?? record.id_pista ?? record.id
                ).filter((id) => id != null).map(String));
                setFavoriteTrackIds(ids);
                localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(ids)));
            } catch {
                if (requestId === albumRequestRef.current) {
                    try {
                        setFavoriteTrackIds(new Set(JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "[]").map(String)));
                    } catch {
                        setFavoriteTrackIds(new Set());
                    }
                }
            } finally {
                if (requestId === albumRequestRef.current) setAlbumPickerLoading(false);
            }
        };

        let playlistRefreshTimer = null;
        const schedulePlaylistRefresh = () => {
            window.clearTimeout(playlistRefreshTimer);
            playlistRefreshTimer = window.setTimeout(loadAvailableAlbums, 120);
        };

        const syncFavoritesFromStorage = () => {
            try {
                setFavoriteTrackIds(new Set(JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "[]").map(String)));
            } catch {
                setFavoriteTrackIds(new Set());
            }
        };

        loadAvailableAlbums();
        window.addEventListener("aethel-auth-change", loadAvailableAlbums);
        window.addEventListener("aethel:playlists-updated", schedulePlaylistRefresh);
        window.addEventListener("aethel:favorites-updated", syncFavoritesFromStorage);
        return () => {
            albumRequestRef.current += 1;
            window.removeEventListener("aethel-auth-change", loadAvailableAlbums);
            window.removeEventListener("aethel:playlists-updated", schedulePlaylistRefresh);
            window.clearTimeout(playlistRefreshTimer);
            window.removeEventListener("aethel:favorites-updated", syncFavoritesFromStorage);
        };
    }, []);

    useEffect(() => {
        if (!isAlbumPickerOpen) return;
        const positionMenu = () => {
            const button = albumPickerButtonRef.current;
            if (!button) return;
            const rect = button.getBoundingClientRect();
            const menuWidth = Math.min(260, window.innerWidth - 24);
            const menuHeight = albumPickerMenuRef.current?.getBoundingClientRect().height
                || Math.min(320, window.innerHeight * 0.48);
            const left = Math.max(12, Math.min(rect.left, window.innerWidth - menuWidth - 12));
            const roomBelow = window.innerHeight - rect.bottom - 10;
            const top = roomBelow >= menuHeight
                ? rect.bottom + 7
                : Math.max(10, rect.top - menuHeight - 7);
            setAlbumPickerPosition({ top, left });
        };
        const handleOutside = (event) => {
            if (albumPickerRef.current?.contains(event.target) || albumPickerMenuRef.current?.contains(event.target)) return;
            setIsAlbumPickerOpen(false);
        };
        const handleEscape = (event) => {
            if (event.key === "Escape") setIsAlbumPickerOpen(false);
        };
        positionMenu();
        window.addEventListener("resize", positionMenu);
        window.addEventListener("scroll", positionMenu, true);
        document.addEventListener("mousedown", handleOutside);
        document.addEventListener("keydown", handleEscape);
        return () => {
            window.removeEventListener("resize", positionMenu);
            window.removeEventListener("scroll", positionMenu, true);
            document.removeEventListener("mousedown", handleOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [isAlbumPickerOpen]);

    const favoriteSongs = useMemo(
        () => songs.filter((song) => favoriteTrackIds.has(String(song.id))),
        [songs, favoriteTrackIds]
    );

    const handleChooseAlbum = async (album) => {
        const albumId = album.id_playlist ?? album.id;
        setPlayingAlbumId(String(albumId));
        setAlbumPickerError("");
        try {
            if (album.isFavorites) {
                if (!favoriteSongs.length) {
                    setAlbumPickerError("Todavía no tienes canciones favoritas.");
                    return;
                }
                onPlayCollection?.(favoriteSongs, "Canciones favoritas");
                setIsAlbumPickerOpen(false);
                return;
            }

            const records = await api.playlistTracks(albumId);
            const queue = (Array.isArray(records) ? records : []).map((track) => {
                const trackId = track.fk_id_pista ?? track.id_pista ?? track.id;
                const librarySong = songs.find((song) => String(song.id) === String(trackId));
                if (librarySong) return librarySong;
                if (track.title || track.titulo) {
                    return {
                        ...track,
                        id: trackId,
                        title: track.title ?? track.titulo,
                        artist: track.artist ?? track.artista ?? "Artista desconocido",
                        hasCover: Boolean(track.portada_tipo || track.ruta_portada)
                    };
                }
                return null;
            }).filter(Boolean);

            if (!queue.length) {
                setAlbumPickerError(`“${album.name}” todavía no tiene canciones.`);
                return;
            }

            onPlayCollection?.(queue, `Álbum: ${album.name}`);
            setIsAlbumPickerOpen(false);
        } catch (error) {
            setAlbumPickerError(error.message || "No se pudieron cargar las canciones del álbum.");
        } finally {
            setPlayingAlbumId(null);
        }
    };
    const effectiveActiveId =
        persistedPlayback?.trackId ?? activeTrackId ?? selectedSongId;

    const effectiveIsPlaying = persistedPlayback
        ? Boolean(persistedPlayback.isPlaying)
        : activeTrackId !== null && activeTrackId !== undefined
            ? Boolean(isPlaying)
            : false;

    const sortSongs = (list) => {
        const copy = [...list];
        const direction = sortDirection === "ascending" ? 1 : -1;

        if (sortBy === "recent") {
            return copy.sort((a, b) => {
                const timeA = Number(a.addedAt ?? a.created_at ?? a.id ?? 0);
                const timeB = Number(b.addedAt ?? b.created_at ?? b.id ?? 0);
                return (timeA - timeB) * direction;
            });
        }

        return copy.sort((a, b) =>
            String(a.title ?? a.titulo ?? "").localeCompare(
                String(b.title ?? b.titulo ?? ""),
                "es",
                { sensitivity: "base" }
            ) * direction
        );
    };

    const generalPlaybackOrder = useMemo(() => sortSongs(songs), [songs, sortBy, sortDirection]);

    useEffect(() => {
        const order = {
            sortBy,
            sortDirection,
            songIds: generalPlaybackOrder.map((song) => String(song.id))
        };
        try {
            localStorage.setItem(LIBRARY_PLAYBACK_ORDER_KEY, JSON.stringify(order));
        } catch {
            // El orden puede sincronizarse en memoria aunque el navegador no permita guardarlo.
        }
        window.dispatchEvent(new CustomEvent("aethel:library-order-updated", { detail: order }));
    }, [generalPlaybackOrder, sortBy, sortDirection]);
    const sections = useMemo(() => {
        const result = [];
        const assignedTrackIds = new Set();
        const playlistKeys = new Set([
            ...Object.keys(storedPlaylists),
            ...Object.keys(backendPlaylistTracks)
        ]);

        playlistKeys.forEach((playlistKey) => {
            const hasBackendList = Object.prototype.hasOwnProperty.call(backendPlaylistTracks, playlistKey);
            const entries = hasBackendList
                ? backendPlaylistTracks[playlistKey]
                : storedPlaylists[playlistKey];
            if (!Array.isArray(entries) || !entries.length) return;

            const album = availableAlbums.find((item) => String(item.id) === String(playlistKey));
            let playlistName = album?.name || `Playlist ${playlistKey}`;
            const mappedTracks = [];

            entries.forEach((entry, idx) => {
                if (entry?.playlistName && !album) {
                    playlistName = entry.playlistName;
                }
                const trackId = entry?.fk_id_pista ?? entry?.id_pista ?? entry?.trackId ?? entry?.id;
                const foundSong = songs.find((song) => String(song.id) === String(trackId));
                if (foundSong) {
                    mappedTracks.push(foundSong);
                    assignedTrackIds.add(String(foundSong.id));
                } else if (entry?.title || entry?.titulo) {
                    mappedTracks.push({
                        id: trackId ?? `local-${playlistKey}-${idx}`,
                        title: entry.title ?? entry.titulo,
                        artist: entry.artist ?? entry.artista ?? "Artista desconocido",
                        duration: entry.duration ?? entry.duracion ?? 0,
                        addedAt: entry.addedAt ?? entry.fecha_agregado ?? idx
                    });
                }
            });

            if (mappedTracks.length > 0) {
                result.push({
                    key: `playlist-${playlistKey}`,
                    title: playlistName,
                    songs: sortSongs(mappedTracks)
                });
            }
        });

        const generalSongs = songs.length ? sortSongs(songs) : [];
        result.push({
            key: "todas",
            title: "Todas",
            songs: generalSongs,
            isGeneral: true,
            assignedTrackIds
        });

        return result;
    }, [songs, storedPlaylists, backendPlaylistTracks, availableAlbums, sortBy, sortDirection]);

    const toggleSection = (sectionKey) => {
        setCollapsedSections((prev) => ({
            ...prev,
            [sectionKey]: !prev[sectionKey]
        }));
    };

    const activateSong = (song, queueSongs = songs, queueLabel = "Biblioteca completa") => {
        const isSameSong = String(effectiveActiveId) === String(song.id);
        if (isSameSong) {
            const nextPlaying = !effectiveIsPlaying;
            writePlaybackStorage({
                ...(readPlaybackStorage() || {}),
                trackId: song.id,
                title: song.title ?? song.titulo ?? "",
                artist: song.artist ?? song.artista ?? "",
                isPlaying: nextPlaying,
                updatedAt: Date.now()
            });
            if (typeof onTogglePause === "function") {
                onTogglePause(song);
            } else {
                onSongSelect?.(song, {
                    action: "toggle",
                    togglePause: true,
                    isPlaying: nextPlaying
                });
            }
            return;
        }

        setSelectedSongId(song.id);
        writePlaybackStorage({
            trackId: song.id,
            title: song.title ?? song.titulo ?? "",
            artist: song.artist ?? song.artista ?? "",
            isPlaying: true,
            updatedAt: Date.now()
        });
        onSongSelect?.(song, { action: "select", queue: queueSongs, queueLabel });
    };

    const handleRowClick = (song, queueSongs = songs, queueLabel = "Biblioteca completa") => {
        activateSong(song, queueSongs, queueLabel);
    };

    const handleCircleClick = (event, song, queueSongs = songs, queueLabel = "Biblioteca completa") => {
        event.preventDefault();
        event.stopPropagation();
        activateSong(song, queueSongs, queueLabel);
    };

    return (
        <aside className="playlist-side">
            <div className="playlist-background-glow"></div>

            <div className="playlist-content">
                <div className="playlist-header">
                    <div className="playlist-header-top">
                        <div className="playlist-heading">
                            <span className="playlist-subtitle">AETHEL MUSIC</span>
                            <h1>MÚSICA</h1>
                        </div>
                        <div className="sort-menu-wrapper">
                            <button
                                type="button"
                                className="sort-text"
                                aria-haspopup="menu"
                                aria-expanded={isSortOpen}
                                onClick={() => setIsSortOpen((prev) => !prev)}
                            >
                                Orden ↕
                            </button>
                            <FilterMenu
                                isOpen={isSortOpen}
                                sortBy={sortBy}
                                sortDirection={sortDirection}
                                onSelectSort={(nextSort) => setSortBy(nextSort)}
                                onSelectDirection={(nextDirection) => setSortDirection(nextDirection)}
                                onClose={() => setIsSortOpen(false)}
                            />
                        </div>
                    </div>

                    <div className="playlist-play-actions">
                        <button
                            type="button"
                            className="play-library-button"
                            disabled={!songs.length}
                            onClick={() => onPlayCollection?.(sortSongs(songs), "Biblioteca completa")}
                        >
                            <img src={playIcon} alt="" /> Reproducir biblioteca
                        </button>
                        <div className="playlist-album-picker" ref={albumPickerRef}>
                            <button
                                type="button"
                                ref={albumPickerButtonRef}
                                className="choose-album-button"
                                aria-haspopup="menu"
                                aria-expanded={isAlbumPickerOpen}
                                onClick={() => {
                                    setAlbumPickerError("");
                                    setIsAlbumPickerOpen((open) => !open);
                                }}
                            >
                                Elegir álbum <span aria-hidden="true">⌄</span>
                            </button>
                            {isAlbumPickerOpen && createPortal(
                                <div
                                    className="playlist-album-picker-layer"
                                    data-theme={document.documentElement.getAttribute("data-theme") || "dark"}
                                >
                                    <div
                                        ref={albumPickerMenuRef}
                                        className="playlist-album-picker-menu is-floating"
                                        role="menu"
                                        style={{ top: `${albumPickerPosition.top}px`, left: `${albumPickerPosition.left}px` }}
                                    >
                                        <span className="playlist-album-picker-title">ELIGE UN ÁLBUM</span>
                                        {albumPickerLoading && <p className="playlist-album-picker-message">Cargando álbumes…</p>}
                                        {albumPickerError && <p className="playlist-album-picker-message is-error" role="alert">{albumPickerError}</p>}
                                        {!albumPickerLoading && !albumPickerError && availableAlbums.length === 0 && (
                                            <p className="playlist-album-picker-message">No hay álbumes disponibles.</p>
                                        )}
                                        {availableAlbums.map((album) => (
                                            <button
                                                type="button"
                                                role="menuitem"
                                                key={album.id}
                                                disabled={playingAlbumId !== null}
                                                onClick={() => handleChooseAlbum(album)}
                                                title={album.name}
                                            >
                                                {playingAlbumId === String(album.id) ? "Cargando…" : album.isFavorites ? `${album.name} · ${favoriteSongs.length}` : album.name}
                                            </button>
                                        ))}
                                    </div>
                                </div>,
                                document.body
                            )}
                        </div>
                    </div>
                </div>
                <div className="music-scroll">
                    {!songs.length && !sections.some((s) => s.songs.length > 0) && (
                        <p className="empty-library" role={error ? "alert" : undefined}>
                            {loading
                                ? "Cargando tu música…"
                                : error || "Aún no hay canciones en tu biblioteca."}
                        </p>
                    )}

                    {sections.map((section) => {
                        const isCollapsed = Boolean(collapsedSections[section.key]);

                        return (
                            <section className="category" key={section.key}>
                                <button
                                    type="button"
                                    className="category-toggle"
                                    aria-expanded={!isCollapsed}
                                    onClick={() => toggleSection(section.key)}
                                >
                                    <h2 className="category-title">{section.title}</h2>
                                    <span className="category-chevron">
                                        {isCollapsed ? "▸" : "▾"}
                                    </span>
                                </button>

                                {!isCollapsed && (
                                    <div className="category-songs">
                                        {section.songs.map((song) => {
                                            const isSelected =
                                                String(effectiveActiveId) === String(song.id);
                                            const songIsPlaying = isSelected && effectiveIsPlaying;
                                            const songIsPaused = isSelected && !effectiveIsPlaying;

                                            const circleClass = songIsPlaying
                                                ? "play-icon is-playing"
                                                : songIsPaused
                                                  ? "play-icon is-paused"
                                                  : "play-icon";

                                            const iconSrc = isSelected ? pauseIcon : playIcon;
                                            const iconAlt = songIsPlaying
                                                ? "Pausar"
                                                : songIsPaused
                                                  ? "Reanudar"
                                                  : "Reproducir";

                                            return (
                                                <div
                                                    key={song.id}
                                                    role="button"
                                                    tabIndex={0}
                                                    className={`song ${isSelected ? "active" : ""} ${
                                                        songIsPlaying
                                                            ? "is-playing"
                                                            : songIsPaused
                                                              ? "is-paused"
                                                              : ""
                                                    }`}
                                                    onClick={() => handleRowClick(song, section.songs, section.isGeneral ? "Biblioteca completa" : `Álbum: ${section.title}`)}
                                                    onKeyDown={(e) => {
                                                        if (e.target !== e.currentTarget) return;
                                                        if (e.key === "Enter" || e.key === " ") {
                                                            e.preventDefault();
                                                            handleRowClick(song, section.songs, section.isGeneral ? "Biblioteca completa" : `Álbum: ${section.title}`);
                                                        }
                                                    }}
                                                >
                                                    <button
                                                        type="button"
                                                        className={circleClass}
                                                        aria-label={iconAlt}
                                                        onClick={(e) => handleCircleClick(e, song, section.songs, section.isGeneral ? "Biblioteca completa" : `Álbum: ${section.title}`)}
                                                    >
                                                        <img src={iconSrc} alt={iconAlt} />
                                                    </button>

                                                    <span className="song-info">
                                                        <span className="song-title">
                                                            {song.title}
                                                        </span>
                                                        <span className="song-artist">
                                                            {song.artist}
                                                        </span>
                                                    </span>

                                                    {isSelected && (
                                                        <span
                                                            className={`equalizer ${
                                                                songIsPlaying
                                                                    ? "is-playing"
                                                                    : "is-paused"
                                                            }`}
                                                            aria-hidden="true"
                                                        >
                                                            <span></span>
                                                            <span></span>
                                                            <span></span>
                                                            <span></span>
                                                        </span>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>
                        );
                    })}
                </div>
            </div>
        </aside>
    );
}

export default List;














