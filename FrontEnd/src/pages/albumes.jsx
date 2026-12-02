// FrontEnd/src/pages/albumes.jsx
/* =========================================================
   1. IMPORTS, ESTADO Y EFECTOS
   ========================================================= */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import "../styles/interfaces_navbar/albumes.css";

import List, { readPlaybackStorage } from "../components/List";

import Favoritos from "../components/albumes/favoritos";
import ListaDeAlbums from "../components/albumes/listadeAlbums";
import CrearAlbum from "../components/albumes/crearAlbum";
import SeleccionarPlaylistMenu from "../components/albumes/seleccionar";

import albumTexture from "../assets/img/Albumes/Album.png";
import { useLibrary } from "../hooks/useLibrary";
import { api } from "../services/api";

const STORAGE_KEYS = {
    colorMode: "aethel_color_mode",
    textSize: "aethel_text_size",
    playlistTracks: "aethel_playlist_tracks_v1",
    albumCovers: "aethel_album_covers_v1"
};

const readLocalMap = (key) => {
    try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
};

const writeLocalMap = (key, value) => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Ignorar errores de cuota de almacenamiento
    }
};

const openAlbumCoverDatabase = () => new Promise((resolve, reject) => {
    if (!window.indexedDB) {
        reject(new Error("El navegador no permite almacenamiento persistente de portadas."));
        return;
    }
    const request = window.indexedDB.open("aethel_album_covers", 1);
    request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains("covers")) {
            database.createObjectStore("covers", { keyPath: "id" });
        }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("No se pudo abrir el almacenamiento de portadas."));
});

const writeCoverToDatabase = async (id, texture) => {
    const database = await openAlbumCoverDatabase();
    try {
        await new Promise((resolve, reject) => {
            const transaction = database.transaction("covers", "readwrite");
            transaction.objectStore("covers").put({ id: String(id), texture });
            transaction.oncomplete = resolve;
            transaction.onerror = () => reject(transaction.error);
            transaction.onabort = () => reject(transaction.error || new Error("No se pudo guardar la portada."));
        });
    } finally {
        database.close();
    }
};

const readPersistedAlbumCovers = async () => {
    const legacyCovers = readLocalMap(STORAGE_KEYS.albumCovers);
    let databaseCovers = {};
    try {
        const database = await openAlbumCoverDatabase();
        try {
            const records = await new Promise((resolve, reject) => {
                const request = database.transaction("covers", "readonly").objectStore("covers").getAll();
                request.onsuccess = () => resolve(request.result || []);
                request.onerror = () => reject(request.error);
            });
            databaseCovers = Object.fromEntries(records.map((record) => [String(record.id), record.texture]));
        } finally {
            database.close();
        }
        let migrationComplete = true;
        for (const [id, texture] of Object.entries(legacyCovers)) {
            if (databaseCovers[id] || typeof texture !== "string") continue;
            try {
                await writeCoverToDatabase(id, texture);
                databaseCovers[id] = texture;
            } catch {
                migrationComplete = false;
            }
        }
        if (migrationComplete && Object.keys(legacyCovers).length) {
            localStorage.removeItem(STORAGE_KEYS.albumCovers);
        }
        return { ...legacyCovers, ...databaseCovers };
    } catch {
        return legacyCovers;
    }
};

const persistAlbumCover = async (id, texture) => {
    const response = await fetch(texture);
    const blob = await response.blob();
    const extension = blob.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
    await api.uploadPlaylistCover(id, new File([blob], `portada.${extension}`, { type: blob.type || "image/png" }));
};

const removePersistedAlbumCover = async (id) => {
    try {
        const database = await openAlbumCoverDatabase();
        try {
            await new Promise((resolve, reject) => {
                const transaction = database.transaction("covers", "readwrite");
                transaction.objectStore("covers").delete(String(id));
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error);
            });
        } finally {
            database.close();
        }
    } catch {
        // La copia local heredada también se limpia debajo.
    }
    const legacyCovers = readLocalMap(STORAGE_KEYS.albumCovers);
    if (Object.prototype.hasOwnProperty.call(legacyCovers, String(id))) {
        delete legacyCovers[String(id)];
        if (Object.keys(legacyCovers).length) writeLocalMap(STORAGE_KEYS.albumCovers, legacyCovers);
        else {
            try {
                localStorage.removeItem(STORAGE_KEYS.albumCovers);
            } catch {
                // La portada ya no se usa; una falla de limpieza no debe interrumpir el flujo.
            }
        }
    }
};

function Albumes() {
    const [colorMode, setColorMode] = useState(() => {
        const saved = localStorage.getItem(STORAGE_KEYS.colorMode);
        return saved === "light" || saved === "dark" ? saved : "dark";
    });

    const [textSize, setTextSize] = useState(() => {
        const saved = Number(localStorage.getItem(STORAGE_KEYS.textSize));
        return saved >= 80 && saved <= 130 ? saved : 100;
    });

    const [albums, setAlbums] = useState([]);
    const [mostrarCrearAlbum, setMostrarCrearAlbum] = useState(false);
    const [mostrarMenuSubir, setMostrarMenuSubir] = useState(false);

    const { songs, loadingSongs, libraryError, refreshSongs } = useLibrary();

    const [albumSeleccionado, setAlbumSeleccionado] = useState(null);
    const [uploadTargetAlbum, setUploadTargetAlbum] = useState(null);
    const [uploadProgress, setUploadProgress] = useState(null);

    const [mostrarFavoritos, setMostrarFavoritos] = useState(false);
    const [favoriteIds, setFavoriteIds] = useState(new Set());
    const [favoriteLoadError, setFavoriteLoadError] = useState("");

    const [localPlaylistMap, setLocalPlaylistMap] = useState(() =>
        readLocalMap(STORAGE_KEYS.playlistTracks)
    );
    const [backendAlbumTracks, setBackendAlbumTracks] = useState({});
    const [loadingAlbumTracks, setLoadingAlbumTracks] = useState(false);
    const [albumTracksError, setAlbumTracksError] = useState("");

    const fileInputRef = useRef(null);

    const initialPlayback = useMemo(() => readPlaybackStorage(), []);
    const [playingTrackId, setPlayingTrackId] = useState(
        () => initialPlayback?.trackId ?? null
    );
    const [isAudioPlaying, setIsAudioPlaying] = useState(
        () => Boolean(initialPlayback?.isPlaying)
    );

    const textScale = textSize / 100;

    useEffect(() => {
        const syncPlayback = (e) => {
            const data = e && "detail" in e ? e.detail : readPlaybackStorage();
            setPlayingTrackId(data?.trackId ?? null);
            setIsAudioPlaying(Boolean(data?.isPlaying));
        };
        window.addEventListener("aethel:playback-updated", syncPlayback);
        return () => window.removeEventListener("aethel:playback-updated", syncPlayback);
    }, []);

    // Sincronizar tema y escala de texto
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

    // Cargar playlists/álbumes desde el backend
    const cargarAlbumes = useCallback(async () => {
        try {
            const data = await api.playlists();
            const savedCovers = await readPersistedAlbumCovers();

            const albumesFormateados = await Promise.all(
                (Array.isArray(data) ? data : []).map(async (album) => {
                    const id = album.id_playlist ?? album.id;
                    const localMap = readLocalMap(STORAGE_KEYS.playlistTracks);
                    const localTracks = localMap[String(id)];
                    let songCount = Number(album.total_canciones ?? album.songs ?? 0);

                    try {
                        const tracks = await api.playlistTracks(id);
                        if (Array.isArray(tracks)) songCount = tracks.length;
                    } catch {
                        if (Array.isArray(localTracks)) songCount = localTracks.length;
                    }

                    let coverUrl = "";
                    try {
                        if (album.portada_tipo) {
                            coverUrl = await api.playlistCoverUrl(id);
                        } else if (savedCovers[String(id)]) {
                            await persistAlbumCover(id, savedCovers[String(id)]);
                            coverUrl = await api.playlistCoverUrl(id);
                        }
                    } catch (error) {
                        console.warn("No se pudo cargar la portada del álbum:", error);
                        coverUrl = savedCovers[String(id)] || "";
                    }

                    return {
                        id,
                        name: album.nombre ?? album.name ?? "Sin nombre",
                        description: album.descripcion || "Playlist personal",
                        songs: songCount,
                        texture: coverUrl || albumTexture
                    };
                })
            );

            const activePlaylistIds = new Set(
                albumesFormateados.map((album) => String(album.id))
            );
            const cachedPlaylistTracks = readLocalMap(STORAGE_KEYS.playlistTracks);
            const validPlaylistTracks = Object.fromEntries(
                Object.entries(cachedPlaylistTracks).filter(([playlistId]) =>
                    activePlaylistIds.has(String(playlistId))
                )
            );
            if (Object.keys(validPlaylistTracks).length !== Object.keys(cachedPlaylistTracks).length) {
                writeLocalMap(STORAGE_KEYS.playlistTracks, validPlaylistTracks);
                setLocalPlaylistMap(validPlaylistTracks);
                window.dispatchEvent(new Event("aethel:playlists-updated"));
            }

            await Promise.all(
                Object.keys(savedCovers)
                    .filter((playlistId) => !activePlaylistIds.has(String(playlistId)))
                    .map(removePersistedAlbumCover)
            );

            setAlbums(albumesFormateados);
        } catch (error) {
            console.error("Error conectando con el backend:", error);
        }
    }, []);

    // Cargar favoritos desde el backend
    const cargarFavoritos = useCallback(async () => {
        try {
            const records = await api.favorites();
            const ids = new Set(
                (Array.isArray(records) ? records : []).map((record) =>
                    Number(record.fk_id_pista ?? record.id_pista ?? record.id)
                )
            );
            setFavoriteIds(ids);
            setFavoriteLoadError("");
        } catch (error) {
            setFavoriteLoadError(error.message || "No se pudieron consultar los favoritos.");
        }
    }, []);

    useEffect(() => {
        cargarAlbumes();
        cargarFavoritos();
    }, [cargarAlbumes, cargarFavoritos]);

    const albumTracksMap = useMemo(() => {
        const result = {};

        albums.forEach((album) => {
            const key = String(album.id);
            const fromBackend = backendAlbumTracks[key] || [];
            const fromLocalEntries = Array.isArray(localPlaylistMap[key])
                ? localPlaylistMap[key]
                : [];

            const fromSongsProp = songs.filter((song) => {
                const pId = song.id_playlist ?? song.playlist_id ?? song.playlist?.id_playlist;
                return pId !== undefined && pId !== null && String(pId) === key;
            });

            const mergedMap = new Map();

            [...fromBackend, ...fromSongsProp].forEach((song) => {
                mergedMap.set(String(song.id), song);
            });

            fromLocalEntries.forEach((entry) => {
                const trackId = String(entry.trackId ?? entry.id);
                if (!mergedMap.has(trackId)) {
                    const matched = songs.find((s) => String(s.id) === trackId);
                    mergedMap.set(
                        trackId,
                        matched || {
                            id: entry.trackId ?? entry.id,
                            title: entry.title ?? entry.titulo ?? "Sin título",
                            artist: entry.artist ?? entry.artista ?? "Artista desconocido",
                            duration: entry.duration ?? 0
                        }
                    );
                }
            });

            result[key] = Array.from(mergedMap.values());
        });

        return result;
    }, [albums, backendAlbumTracks, localPlaylistMap, songs]);

    const favoriteSongs = useMemo(() => {
        return songs.filter((song) => favoriteIds.has(Number(song.id)));
    }, [songs, favoriteIds]);

    const handleLoadAlbumSongs = async (album) => {
        if (!album) return;
        setAlbumSeleccionado(album);
        setAlbumTracksError("");
        setLoadingAlbumTracks(true);

        try {
            if (typeof api.playlistTracks === "function") {
                const tracks = await api.playlistTracks(album.id);
                const formatted = (Array.isArray(tracks) ? tracks : []).map((t, i) => {
                    const trackId = t.fk_id_pista ?? t.id_pista ?? t.id;
                    const librarySong = songs.find((song) => String(song.id) === String(trackId));
                    return {
                        ...(librarySong || {}),
                        ...t,
                        id: trackId ?? `track-${i}`,
                        title: t.title ?? t.titulo ?? librarySong?.title ?? "Sin título",
                        artist: t.artist ?? t.artista ?? librarySong?.artist ?? "Artista desconocido",
                        duration: t.duration ?? t.duracion ?? librarySong?.duration ?? 0
                    };
                });
                setBackendAlbumTracks((prev) => ({
                    ...prev,
                    [String(album.id)]: formatted
                }));
            }
        } catch (error) {
            console.warn("Usando caché local de canciones para la playlist:", error);
        } finally {
            setLoadingAlbumTracks(false);
        }
    };

    /* =========================================================
       2. HANDLERS
       ========================================================= */

    const handleSelectAlbum = (album) => {
        setAlbumSeleccionado(album);
    };

    const handlePlayLibraryTrack = (song, meta = {}) => {
        window.dispatchEvent(new CustomEvent("aethel:request-playback", {
            detail: { song, meta }
        }));
    };
    const handleOpenFavorites = async () => {
        setMostrarFavoritos(true);
        await cargarFavoritos();
    };

    const handleRemoveFavorite = async (song) => {
        try {
            if (typeof api.removeFavorite === "function") {
                await api.removeFavorite(song.id);
            } else if (typeof api.toggleFavorite === "function") {
                await api.toggleFavorite(song.id);
            }
            setFavoriteIds((prev) => {
                const next = new Set(prev);
                next.delete(Number(song.id));
                return next;
            });
        } catch (error) {
            alert(error.message || "No se pudo quitar la canción de favoritas.");
        }
    };

    // Botón principal SUBIR MÚSICA: abre/cierra el menú desplegable pidiendo seleccionar una playlist
    const handleUploadButtonClick = async (event) => {
        event.preventDefault();
        event.stopPropagation();

        if (mostrarMenuSubir) {
            setMostrarMenuSubir(false);
            return;
        }

        setMostrarMenuSubir(true);
        await cargarAlbumes();
    };

    // Al elegir una playlist en el menú desplegable, dispara el selector de archivo
    const handleChoosePlaylistForUpload = (album) => {
        setMostrarMenuSubir(false);
        setAlbumSeleccionado(album);
        setUploadTargetAlbum(album);

        window.setTimeout(() => {
            fileInputRef.current?.click();
        }, 40);
    };

    const persistSongInLocalPlaylist = (album, songObj) => {
        const key = String(album.id);
        setLocalPlaylistMap((prev) => {
            const currentList = Array.isArray(prev[key]) ? prev[key] : [];
            const exists = currentList.some(
                (item) => String(item.trackId ?? item.id) === String(songObj.id)
            );
            if (exists) return prev;

            const updated = {
                ...prev,
                [key]: [
                    ...currentList,
                    {
                        id: songObj.id,
                        trackId: songObj.id,
                        title: songObj.title,
                        artist: songObj.artist,
                        duration: songObj.duration ?? 0,
                        playlistId: album.id,
                        playlistName: album.name
                    }
                ]
            };
            writeLocalMap(STORAGE_KEYS.playlistTracks, updated);
            window.dispatchEvent(new Event("aethel:playlists-updated"));
            return updated;
        });
    };

    const handleFileChange = async (event) => {
        const archivos = Array.from(event.target.files || []);
        const targetAlbum = uploadTargetAlbum || albumSeleccionado;

        if (archivos.length === 0) return;

        if (!targetAlbum) {
            alert("Selecciona primero una playlist en el menú desplegable.");
            event.target.value = "";
            return;
        }

        const resultados = { importados: 0, duplicados: 0, rechazados: [] };
        setUploadProgress({ current: 0, total: archivos.length });

        try {
            for (let index = 0; index < archivos.length; index += 1) {
                const archivo = archivos[index];
                setUploadProgress({ current: index + 1, total: archivos.length });

                try {
                    const result = await api.importTrack(archivo);
                    if (result.estado === "duplicado") {
                        resultados.duplicados += 1;
                        continue;
                    }
                    if (!result.pista || result.estado !== "importado") {
                        resultados.rechazados.push(`${archivo.name}: ${result.mensaje || "No se pudo importar."}`);
                        continue;
                    }

                    await api.addPlaylistTrack(targetAlbum.id, result.pista.id_pista);
                    persistSongInLocalPlaylist(targetAlbum, {
                        id: result.pista.id_pista,
                        title: result.pista.titulo ?? archivo.name.replace(/\.[^/.]+$/, ""),
                        artist: result.pista.artista ?? "Artista desconocido",
                        duration: result.pista.duracion ?? 0
                    });
                    resultados.importados += 1;
                } catch (error) {
                    resultados.rechazados.push(`${archivo.name}: ${error.message || "Error de carga."}`);
                }
            }

            if (resultados.importados > 0) {
                await refreshSongs();
                await handleLoadAlbumSongs(targetAlbum);
                await cargarAlbumes();
            }

            const resumen = `Se agregaron ${resultados.importados} de ${archivos.length} canciones a "${targetAlbum.name}".`;
            const detalles = [
                resultados.duplicados ? `${resultados.duplicados} duplicada(s) omitida(s).` : "",
                resultados.rechazados.length ? `${resultados.rechazados.length} archivo(s) no se pudieron agregar: ${resultados.rechazados.slice(0, 3).join("; ")}` : ""
            ].filter(Boolean).join("\n");
            alert([resumen, detalles].filter(Boolean).join("\n"));
        } finally {
            setUploadProgress(null);
            event.target.value = "";
        }
    };
    const handleAddExistingSongToAlbum = async (albumId, song) => {
        const targetAlbum = albums.find((a) => String(a.id) === String(albumId));
        if (!targetAlbum) return;

        try {
            if (typeof api.addPlaylistTrack === "function") {
                await api.addPlaylistTrack(albumId, song.id);
            }
            persistSongInLocalPlaylist(targetAlbum, song);
        } catch (error) {
            persistSongInLocalPlaylist(targetAlbum, song);
            console.warn("Guardado localmente en playlist:", error);
        }
    };

    const handleRemoveSongFromAlbum = async (albumId, song) => {
        try {
            if (typeof api.removePlaylistTrack === "function") {
                await api.removePlaylistTrack(albumId, song.id);
            }
        } catch (error) {
            console.warn("Eliminando referencia local de playlist:", error);
        }

        const key = String(albumId);
        setLocalPlaylistMap((prev) => {
            const currentList = Array.isArray(prev[key]) ? prev[key] : [];
            const updated = {
                ...prev,
                [key]: currentList.filter(
                    (item) => String(item.trackId ?? item.id) !== String(song.id)
                )
            };
            writeLocalMap(STORAGE_KEYS.playlistTracks, updated);
            window.dispatchEvent(new Event("aethel:playlists-updated"));
            return updated;
        });

        setBackendAlbumTracks((prev) => {
            const currentList = prev[key] || [];
            return {
                ...prev,
                [key]: currentList.filter((item) => String(item.id) !== String(song.id))
            };
        });
    };

    const handleCreateAlbum = async (newAlbum) => {
        try {
            const data = await api.createPlaylist(newAlbum.titulo_album);
            const createdId = data.id_playlist ?? data.id;
            let coverSaveError = null;

            if (newAlbum.texture && newAlbum.texture !== albumTexture) {
                try {
                    await persistAlbumCover(createdId, newAlbum.texture);
                } catch (error) {
                    coverSaveError = error;
                }
            }

            const albumCreado = {
                id: createdId,
                name: data.nombre ?? newAlbum.titulo_album,
                description: "Playlist personal",
                songs: 0,
                texture: newAlbum.texture || albumTexture
            };

            setAlbums((previousAlbums) => [...previousAlbums, albumCreado]);
            setMostrarCrearAlbum(false);
            if (coverSaveError) {
                alert(`El álbum se creó, pero no se pudo guardar su portada: ${coverSaveError.message}`);
            }
        } catch (error) {
            console.error("Error creando álbum:", error);
            alert(error.message || "No se pudo crear el álbum.");
        }
    };

    const handleDeleteAlbum = (albumId) => {
        setAlbums((previousAlbums) =>
            previousAlbums.filter((album) => String(album.id) !== String(albumId))
        );

        const key = String(albumId);
        const updatedPlaylistMap = readLocalMap(STORAGE_KEYS.playlistTracks);
        delete updatedPlaylistMap[key];
        writeLocalMap(STORAGE_KEYS.playlistTracks, updatedPlaylistMap);
        setLocalPlaylistMap(updatedPlaylistMap);

        void removePersistedAlbumCover(key);

        window.dispatchEvent(new Event("aethel:playlists-updated"));

        if (String(albumSeleccionado?.id) === String(albumId)) {
            setAlbumSeleccionado(null);
        }
    };

    const handleUpdateAlbum = async (updatedAlbum) => {
        await api.updatePlaylist(updatedAlbum.id, updatedAlbum.name);

        if (updatedAlbum.texture && updatedAlbum.texture !== albumTexture) {
            await persistAlbumCover(updatedAlbum.id, updatedAlbum.texture);
        } else {
            await api.deletePlaylistCover(updatedAlbum.id);
            await removePersistedAlbumCover(updatedAlbum.id);
        }

        setAlbums((previousAlbums) =>
            previousAlbums.map((album) =>
                String(album.id) === String(updatedAlbum.id)
                    ? { ...album, ...updatedAlbum }
                    : album
            )
        );
    };

    /* =========================================================
       3. RENDER PRINCIPAL
       ========================================================= */

    return (
        <div
            className="albumes-container"
            data-theme={colorMode}
            style={{ "--cfg-text-scale": textScale }}
        >
            <List
                songs={songs}
                loading={loadingSongs}
                error={libraryError}
                onSongSelect={handlePlayLibraryTrack}
                onPlayCollection={(queue, queueLabel = "Biblioteca completa") => {
                    if (queue.length) handlePlayLibraryTrack(queue[0], { queue, queueLabel });
                }}
                activeTrackId={playingTrackId}
                isPlaying={isAudioPlaying}
            />

            <main
                className="albumes-main"
                data-theme={colorMode}
                style={{ "--cfg-text-scale": textScale }}
            >
                <div className="albumes-background"></div>

                <div className="albumes-content">
                    <div className="albumes-header">
                        <div>
                            <span className="albumes-subtitle">TU BIBLIOTECA</span>
                            <h1>ÁLBUMES</h1>
                            <p>Organiza tu música en tus propias playlists.</p>
                        </div>

                        <div className="albumes-header-buttons">
                            <button
                                type="button"
                                className="create-album-button"
                                onClick={() => setMostrarCrearAlbum(true)}
                            >
                                <span className="create-icon">+</span>
                                <span>CREAR PLAYLIST</span>
                            </button>

                            <div className="upload-dropdown-anchor">
                                <button
                                    type="button"
                                    className="upload-music-button"
                                    disabled={Boolean(uploadProgress)}
                                    aria-haspopup="menu"
                                    aria-expanded={mostrarMenuSubir}
                                    onClick={handleUploadButtonClick}
                                >
                                    <span className="upload-icon">↑</span>
                                    <span>{uploadProgress ? `SUBIENDO ${uploadProgress.current}/${uploadProgress.total}` : "SUBIR MÚSICA"}</span>
                                </button>

                                <SeleccionarPlaylistMenu
                                    isOpen={mostrarMenuSubir}
                                    albums={albums}
                                    selectedAlbumId={uploadTargetAlbum?.id ?? albumSeleccionado?.id}
                                    onSelectAlbum={handleChoosePlaylistForUpload}
                                    onCreateNewPlaylist={() => {
                                        setMostrarMenuSubir(false);
                                        setMostrarCrearAlbum(true);
                                    }}
                                    onClose={() => setMostrarMenuSubir(false)}
                                />
                            </div>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".mp3,.wav,.aiff,.m4a,.opus"
                                multiple
                                style={{ display: "none" }}
                                onChange={handleFileChange}
                            />
                        </div>
                    </div>

                    <Favoritos
                        songs={favoriteSongs}
                        loadError={favoriteLoadError}
                        onOpen={handleOpenFavorites}
                        isOpen={mostrarFavoritos}
                        onClose={() => setMostrarFavoritos(false)}
                        activeTrackId={playingTrackId}
                        isPlaying={isAudioPlaying}
                        onPlaySong={handlePlayLibraryTrack}
                        onRemoveFavorite={handleRemoveFavorite}
                    />

                    <ListaDeAlbums
                        albums={albums}
                        allSongs={songs}
                        albumTracksMap={albumTracksMap}
                        loadingTracks={loadingAlbumTracks}
                        tracksError={albumTracksError}
                        activeTrackId={playingTrackId}
                        isPlaying={isAudioPlaying}
                        onCreate={() => setMostrarCrearAlbum(true)}
                        onDelete={handleDeleteAlbum}
                        onUpdate={handleUpdateAlbum}
                        onSelectAlbum={handleSelectAlbum}
                        onOpenAlbumSongs={handleLoadAlbumSongs}
                        onPlaySong={handlePlayLibraryTrack}
                        onRemoveSongFromAlbum={handleRemoveSongFromAlbum}
                        onAddSongToAlbum={handleAddExistingSongToAlbum}
                        onUploadToAlbum={handleChoosePlaylistForUpload}
                    />
                </div>
            </main>

            {mostrarCrearAlbum && (
                <CrearAlbum
                    onClose={() => setMostrarCrearAlbum(false)}
                    onCreate={handleCreateAlbum}
                />
            )}
        </div>
    );
}

export default Albumes;





