/* =========================================================
   1. IMPORTS, ESTADO Y EFECTOS
   ========================================================= */

import { useEffect, useRef, useState } from "react";
import "../styles/interfaces_navbar/home.css";

import List from "../components/List";

import playIcon from "../assets/img/reproductor_icons/play.png";
import pausaIcon from "../assets/img/reproductor_icons/pausa.png";
import atras15Icon from "../assets/img/reproductor_icons/atras15.png";
import atrasIcon from "../assets/img/reproductor_icons/atras.png";
import repetirIcon from "../assets/img/reproductor_icons/repetir.png";
import adelante15Icon from "../assets/img/reproductor_icons/adelante15.png";
import adelanteIcon from "../assets/img/reproductor_icons/adelante.png";
import favoritosIcon from "../assets/img/reproductor_icons/favoritos.png";
import shuffleIcon from "../assets/img/DJ_icons/shuffle.png";
import logoTri from "../assets/img/Logotri.png";
import { useLibrary } from "../hooks/useLibrary";
import { api, loadTrackAudioUrl, loadTrackCoverUrl } from "../services/api";
import { readPlaybackStorage, writePlaybackStorage } from "../components/List";

const STORAGE_KEYS = {
    colorMode: "aethel_color_mode",
    textSize: "aethel_text_size",
    favorites: "aethel_favorites_v1"
};

function Home({ compact = false }) {
    const { songs, loadingSongs, libraryError } = useLibrary();
    const audioRef = useRef(null);
    const selectedSongRef = useRef(null);
    const switchingTrackRef = useRef(false);
    const playbackRequestRef = useRef(null);
    const playbackRequestIdRef = useRef(0);
    const playbackQueueRef = useRef([]);
    const shuffleRemainingRef = useRef([]);
    const favoriteRequestIdRef = useRef(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [audioError, setAudioError] = useState("");
    const [colorMode, setColorMode] = useState(() => {
        const saved = localStorage.getItem(STORAGE_KEYS.colorMode);
        return saved === "light" || saved === "dark" ? saved : "dark";
    });

    const [textSize, setTextSize] = useState(() => {
        const saved = Number(localStorage.getItem(STORAGE_KEYS.textSize));
        return saved >= 80 && saved <= 130 ? saved : 100;
    });

    const [isPlaying, setIsPlaying] = useState(false);

    const [selectedSong, setSelectedSong] = useState(null);
    const [queueLabel, setQueueLabel] = useState("Biblioteca completa");

    const [isRepeat, setIsRepeat] = useState(false);
    const [isShuffle, setIsShuffle] = useState(false);

    const [favoriteIds, setFavoriteIds] = useState(() => {
        try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.favorites) || "[]").map(String)); } catch { return new Set(); }
    });
    const isFavorite = selectedSong ? favoriteIds.has(String(selectedSong.id)) : false;

    const [favoriteAnimState, setFavoriteAnimState] = useState("");

    const textScale = textSize / 100;
    useEffect(() => {
        let active = true;
        const syncFavorites = () => {
            const requestId = ++favoriteRequestIdRef.current;
            const hasSession = Boolean(
                localStorage.getItem("aethel_access_token") || localStorage.getItem("token")
            );
            if (!hasSession) {
                setFavoriteIds(new Set());
                localStorage.removeItem(STORAGE_KEYS.favorites);
                return;
            }

            api.favorites().then((records) => {
                if (!active || requestId !== favoriteRequestIdRef.current || !Array.isArray(records)) return;
                const ids = new Set();
                records.forEach((record) => {
                    const id = record.fk_id_pista ?? record.id_pista ?? record.id;
                    if (id != null) ids.add(String(id));
                });
                setFavoriteIds(ids);
                localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(Array.from(ids)));
            }).catch(() => {});
        };

        syncFavorites();
        window.addEventListener("aethel-auth-change", syncFavorites);
        return () => {
            active = false;
            window.removeEventListener("aethel-auth-change", syncFavorites);
        };
    }, []);

    useEffect(() => {
        const syncPreferences = () => {
            const attrTheme = document.documentElement.getAttribute("data-theme");
            const savedTheme = localStorage.getItem(STORAGE_KEYS.colorMode);
            const nextTheme =
                attrTheme === "light" || attrTheme === "dark"
                    ? attrTheme
                    : savedTheme === "light" || savedTheme === "dark"
                        ? savedTheme
                        : "dark";

            const cssScale = Number(
                getComputedStyle(document.documentElement).getPropertyValue("--cfg-text-scale")
            );
            const savedText = Number(localStorage.getItem(STORAGE_KEYS.textSize));

            setColorMode(nextTheme);

            if (!Number.isNaN(cssScale) && cssScale > 0) {
                setTextSize(Math.round(cssScale * 100));
            } else if (savedText >= 80 && savedText <= 130) {
                setTextSize(savedText);
            }
        };

        syncPreferences();

        const observer = new MutationObserver(syncPreferences);
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme", "style"]
        });

        window.addEventListener("storage", syncPreferences);

        return () => {
            observer.disconnect();
            window.removeEventListener("storage", syncPreferences);
        };
    }, []);


    /* =========================================================
       2. HANDLERS
       ========================================================= */

    const handleSongClick = async (song, meta = {}) => {
        const audio = audioRef.current;
        if (!audio || !song) return;
        const currentSong = selectedSongRef.current || selectedSong;
        const isSameSong = String(currentSong?.id) === String(song.id);

        if (isSameSong && meta.togglePause) {
            if (audio.paused) audio.play().catch(() => {});
            else audio.pause();
            return;
        }
        if (!meta.togglePause) {
            const nextQueue = Array.isArray(meta.queue) && meta.queue.length
                ? meta.queue
                : songs.length ? songs : [song];
            playbackQueueRef.current = nextQueue;
            if (!meta.keepShuffleBag) shuffleRemainingRef.current = [];
            setQueueLabel(meta.queueLabel || "Biblioteca completa");
        }
        if (isSameSong && !audio.paused && meta.action !== "toggle") return;

        const requestId = ++playbackRequestIdRef.current;
        switchingTrackRef.current = true;
        setIsPlaying(false);
        setCurrentTime(0);
        setAudioError("");
        writePlaybackStorage({
            trackId: song.id,
            title: song.title ?? "",
            artist: song.artist ?? "",
            isPlaying: false,
            updatedAt: Date.now()
        });
        audio.pause();
        try {
            const audioUrl = song.audioUrl || (await loadTrackAudioUrl(song.id));
            if (requestId !== playbackRequestIdRef.current) return;
            const nextSong = { ...song, audioUrl, coverUrl: song.coverUrl || "" };
            selectedSongRef.current = nextSong;
            setSelectedSong(nextSong);
            if (!song.coverUrl) {
                loadTrackCoverUrl(song.id).then((coverUrl) => {
                    if (coverUrl && requestId === playbackRequestIdRef.current) {
                        setSelectedSong((current) => {
                            if (String(current?.id) !== String(song.id)) return current;
                            const updated = { ...current, coverUrl };
                            selectedSongRef.current = updated;
                            return updated;
                        });
                    }
                });
            }
            audio.src = audioUrl;
            audio.load();
            await audio.play();
        } catch (error) {
            if (requestId !== playbackRequestIdRef.current || error.name === "AbortError") return;
            const failedSong = { ...song, audioUrl: "" };
            selectedSongRef.current = failedSong;
            setSelectedSong(failedSong);
            switchingTrackRef.current = false;
            setIsPlaying(false);
            writePlaybackStorage({
                trackId: song.id,
                title: song.title ?? "",
                artist: song.artist ?? "",
                isPlaying: false,
                updatedAt: Date.now()
            });
            setAudioError(error.message || "El navegador no pudo reproducir este archivo de audio.");
        }
    };

    playbackRequestRef.current = handleSongClick;
    useEffect(() => {
        const handlePlaybackRequest = (event) => {
            const { song, meta } = event.detail || {};
            playbackRequestRef.current?.(song, meta || {});
        };
        window.addEventListener("aethel:request-playback", handlePlaybackRequest);
        return () => window.removeEventListener("aethel:request-playback", handlePlaybackRequest);
    }, []);
    useEffect(() => {
        const clearPlayerForLogout = () => {
            playbackRequestIdRef.current += 1;
            const audio = audioRef.current;
            selectedSongRef.current = null;
            switchingTrackRef.current = false;
            if (audio) {
                audio.pause();
                audio.removeAttribute("src");
                audio.load();
            }
            setSelectedSong(null);
            playbackQueueRef.current = [];
            setQueueLabel("Biblioteca completa");
            setIsPlaying(false);
            setCurrentTime(0);
            setDuration(0);
            setAudioError("");
            localStorage.removeItem("aethel_playback_state_v1");
            window.dispatchEvent(new CustomEvent("aethel:playback-updated", { detail: null }));
        };
        window.addEventListener("aethel:logout", clearPlayerForLogout);
        return () => window.removeEventListener("aethel:logout", clearPlayerForLogout);
    }, []);
    const handleTogglePlay = () => {
        const audio = audioRef.current;
        if (!audio || !selectedSong?.audioUrl) {
            setAudioError(selectedSong ? "No se pudo cargar el audio." : "Selecciona una canción primero.");
            return;
        }
        if (audio.paused) {
            audio.play().then(() => setIsPlaying(true)).catch(() => setAudioError("El navegador no pudo reproducir este archivo de audio."));
        } else {
            audio.pause();
            setIsPlaying(false);
        }
    };

    const seekTo = (event) => {
        if (!audioRef.current || !duration) return;
        const rect = event.currentTarget.getBoundingClientRect();
        audioRef.current.currentTime = Math.max(0, Math.min(duration, ((event.clientX - rect.left) / rect.width) * duration));
    };
    const skipBy = (seconds) => {
        if (audioRef.current) audioRef.current.currentTime = Math.max(0, Math.min(duration || 0, audioRef.current.currentTime + seconds));
    };
    const selectAdjacent = (step) => {
        const queue = playbackQueueRef.current.length ? playbackQueueRef.current : songs;
        if (!queue.length) return false;
        const currentId = String(selectedSongRef.current?.id ?? selectedSong?.id);

        if (step > 0 && isShuffle && queue.length > 1) {
            const candidates = queue.filter((song) => String(song.id) !== currentId);
            let remaining = shuffleRemainingRef.current.filter((id) =>
                candidates.some((song) => String(song.id) === id)
            );
            if (!remaining.length) {
                remaining = candidates.map((song) => String(song.id));
                for (let i = remaining.length - 1; i > 0; i -= 1) {
                    const randomIndex = Math.floor(Math.random() * (i + 1));
                    [remaining[i], remaining[randomIndex]] = [remaining[randomIndex], remaining[i]];
                }
            }
            const nextId = remaining.shift();
            shuffleRemainingRef.current = remaining;
            const nextSong = candidates.find((song) => String(song.id) === nextId);
            if (!nextSong) return false;
            handleSongClick(nextSong, { queue, queueLabel, keepShuffleBag: true });
            return true;
        }

        const index = queue.findIndex((song) => String(song.id) === currentId);
        const nextIndex = index < 0 ? (step > 0 ? 0 : queue.length - 1) : index + step;
        if (nextIndex < 0 || nextIndex >= queue.length) return false;
        handleSongClick(queue[nextIndex], { queue, queueLabel, keepShuffleBag: isShuffle });
        return true;
    };
    const formatTime = (seconds) => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, "0")}`;


    const handleToggleRepeat = () => {
        setIsRepeat((prev) => !prev);
    };

    const handleToggleShuffle = () => {
        shuffleRemainingRef.current = [];
        setIsShuffle((prev) => !prev);
    };

    const handleToggleFavorite = async () => {
        if (!selectedSong) return;
        const id = String(selectedSong.id);
        const wasFavorite = favoriteIds.has(id);
        setFavoriteAnimState(wasFavorite ? "is-unfavoriting" : "is-popping");
        const nextIds = new Set(favoriteIds);
        if (wasFavorite) nextIds.delete(id); else nextIds.add(id);
        setFavoriteIds(nextIds);
        localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(Array.from(nextIds)));
        window.dispatchEvent(new Event("aethel:favorites-updated"));
        try {
            if (wasFavorite) await api.removeFavoriteByTrack(selectedSong.id);
            else await api.addFavorite(selectedSong.id);
        } catch (error) {
            const rolledBack = new Set(nextIds);
            if (wasFavorite) rolledBack.add(id); else rolledBack.delete(id);
            setFavoriteIds(rolledBack);
            localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(Array.from(rolledBack)));
            window.dispatchEvent(new Event("aethel:favorites-updated"));
            setAudioError(error.message || "No se pudo actualizar favoritos.");
        }
    };
    const handleFavoriteAnimationEnd = () => {
        setFavoriteAnimState("");
    };


    /* =========================================================
       3. RENDER PRINCIPAL
       ========================================================= */

    return (
        <div
            className={"home-container " + (compact ? "home-player-compact" : "")}
            data-theme={colorMode}
            style={{ "--cfg-text-scale": textScale }}
        >

            {/* -----------------------------------------------------
                LISTA DE CANCIONES
            ----------------------------------------------------- */}

            {!compact && <aside className="playlist-side">

                <List
                    songs={songs}
                    loading={loadingSongs}
                    error={libraryError}
                    onSongSelect={handleSongClick}
                    onTogglePause={handleTogglePlay}
                    activeTrackId={selectedSong?.id ?? null}
                    isPlaying={isPlaying}
                    onPlayCollection={(queue, queueLabel = "Biblioteca completa") => {
                        if (queue.length) handleSongClick(queue[0], { queue, queueLabel });
                    }}
                />

            </aside>}


            {/* -----------------------------------------------------
                REPRODUCTOR
            ----------------------------------------------------- */}

            <main
                className={`player-side ${
                    isPlaying ? "is-playing" : ""
                }`}
                data-theme={colorMode}
                style={{ "--cfg-text-scale": textScale }}
            >
                <div className="player-background"></div>

                <div className="player-content">

                    {/* ---------------------------------------------
                        PORTADA
                    --------------------------------------------- */}

                    <div className="album-art">

                        <div className="album-glow"></div>

                        <img
                            src={selectedSong?.coverUrl || logoTri}
                            alt={selectedSong?.title ? `Portada de ${selectedSong.title}` : "Aethel Music"}
                            className={`logo-player${selectedSong?.coverUrl ? " has-cover" : " is-default-logo"}`}
                            onError={(event) => {
                                event.currentTarget.src = logoTri;
                                event.currentTarget.classList.remove("has-cover");
                                event.currentTarget.classList.add("is-default-logo");
                            }}
                        />

                    </div>


                    {/* ---------------------------------------------
                        INFORMACIÓN DE LA CANCIÓN
                    --------------------------------------------- */}

                    <div className="now-playing">

                        <span className="playing-label" title={queueLabel}>
                            {selectedSong ? (isPlaying ? "REPRODUCIENDO" : "PAUSADO") : "LISTO PARA REPRODUCIR"}{selectedSong ? ` · ${queueLabel.startsWith("Álbum:") ? "ÁLBUM" : "BIBLIOTECA"}` : ""}
                        </span>

                        <h2>
                            {selectedSong?.title || "Selecciona una canción"}
                        </h2>

                        <p>{selectedSong?.artist || "Explora tu biblioteca para comenzar"}</p>

                    </div>


                    {/* ---------------------------------------------
                        PROGRESO
                    --------------------------------------------- */}

                    <div className="time-controls">

                        <span>
                            {formatTime(currentTime)}
                        </span>

                        <div className="progress-bar" onClick={seekTo} role="slider" aria-label="Posición de reproducción" aria-valuemin={0} aria-valuemax={Math.floor(duration)} aria-valuenow={Math.floor(currentTime)} aria-disabled={!selectedSong || !duration} tabIndex={selectedSong && duration ? 0 : -1}>

                            <div className="progress-fill" style={{ width: duration ? `${(currentTime / duration) * 100}%` : "0%" }}></div>

                            <div className="progress-dot" style={{ left: duration ? `${(currentTime / duration) * 100}%` : "0%" }}></div>

                        </div>

                        <span>
                            {formatTime(duration || selectedSong?.duration)}
                        </span>

                    </div>


                    {/* ---------------------------------------------
                        CONTROLES PRINCIPALES
                    --------------------------------------------- */}

                    <div className="player-controls">

                        <button
                            type="button"
                            title="Retroceder 15 segundos"
                            disabled={!selectedSong}
                            onClick={() => skipBy(-15)}
                        >
                            <img
                                src={atras15Icon}
                                alt="Retroceder 15 segundos"
                            />
                        </button>

                        <button
                            type="button"
                            title="Canción anterior"
                            disabled={!selectedSong}
                            onClick={() => selectAdjacent(-1)}
                        >
                            <img
                                src={atrasIcon}
                                alt="Canción anterior"
                            />
                        </button>

                        <button
                            type="button"
                            className="play-button"
                            title={
                                isPlaying
                                    ? "Pausar"
                                    : "Reproducir"
                            }
                            disabled={!selectedSong}
                            onClick={handleTogglePlay}
                        >
                            <img
                                src={
                                    isPlaying
                                        ? pausaIcon
                                        : playIcon
                                }
                                alt={
                                    isPlaying
                                        ? "Pausar"
                                        : "Reproducir"
                                }
                            />
                        </button>

                        <button
                            type="button"
                            title="Canción siguiente"
                            disabled={!selectedSong}
                            onClick={() => selectAdjacent(1)}
                        >
                            <img
                                src={adelanteIcon}
                                alt="Canción siguiente"
                            />
                        </button>

                        <button
                            type="button"
                            title="Avanzar 15 segundos"
                            disabled={!selectedSong}
                            onClick={() => skipBy(15)}
                        >
                            <img
                                src={adelante15Icon}
                                alt="Avanzar 15 segundos"
                            />
                        </button>

                    </div>


                    {/* ---------------------------------------------
                        CONTROLES SECUNDARIOS
                    --------------------------------------------- */}

                    <div className="secondary-controls">

                        <button
                            type="button"
                            className={`shuffle-button ${isShuffle ? "is-active" : ""}`}
                            aria-pressed={isShuffle}
                            title={isShuffle ? "Aleatorio: Activado" : "Aleatorio: Desactivado"}
                            disabled={!selectedSong}
                            onClick={handleToggleShuffle}
                        >
                            <img src={shuffleIcon} alt="Reproducción aleatoria" />
                        </button>

                        <button
                            type="button"
                            className={`repeat-button ${
                                isRepeat ? "is-active" : ""
                            }`}
                            aria-pressed={isRepeat}
                            title={
                                isRepeat
                                    ? "Repetir: Activado"
                                    : "Repetir: Desactivado"
                            }
                            onClick={handleToggleRepeat}
                        >
                            <img
                                src={repetirIcon}
                                alt="Repetir"
                            />
                        </button>

                        <button
                            type="button"
                            className={`favorite-button ${
                                isFavorite ? "is-favorite" : ""
                            } ${favoriteAnimState}`}
                            aria-pressed={isFavorite}
                            title={
                                isFavorite
                                    ? "Quitar de favoritos"
                                    : "Agregar a favoritos"
                            }
                            disabled={!selectedSong}
                            onClick={handleToggleFavorite}
                            onAnimationEnd={handleFavoriteAnimationEnd}
                        >
                            <img
                                src={favoritosIcon}
                                alt="Favorito"
                            />
                        </button>

                    </div>

                </div>

                <audio
                    ref={audioRef}
                    preload="metadata"
                    onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
                    onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
                    onPlay={() => {
                        switchingTrackRef.current = false;
                        setIsPlaying(true);
                        const current = selectedSongRef.current;
                        if (current) writePlaybackStorage({ trackId: current.id, title: current.title ?? "", artist: current.artist ?? "", isPlaying: true, updatedAt: Date.now() });
                    }}
                    onPause={() => {
                        if (switchingTrackRef.current || (audioRef.current && !audioRef.current.paused)) return;
                        setIsPlaying(false);
                        const current = selectedSongRef.current;
                        if (current) writePlaybackStorage({ trackId: current.id, title: current.title ?? "", artist: current.artist ?? "", isPlaying: false, updatedAt: Date.now() });
                    }}
                    loop={isRepeat}
                    onEnded={() => {
                        if (selectAdjacent(1)) return;
                        setIsPlaying(false);
                        const current = selectedSongRef.current;
                        if (current) writePlaybackStorage({ trackId: current.id, title: current.title ?? "", artist: current.artist ?? "", isPlaying: false, updatedAt: Date.now() });
                    }}
                />
                {(audioError || libraryError) && <p role="alert" className="player-error">{audioError || libraryError}</p>}

            </main>

        </div>
    );
}

export default Home;














