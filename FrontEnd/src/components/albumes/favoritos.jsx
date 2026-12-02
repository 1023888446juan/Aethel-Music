// FrontEnd/src/components/albumes/favoritos.jsx
import { useEffect, useState } from "react";
import ListaCanciones from "./listacanciones";
import favoritosIcon from "../../assets/img/reproductor_icons/favoritos.png";

const FAVORITES_STORAGE_KEY = "aethel_favorites_v1";

function readLocalFavIds() {
    try {
        const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
        return [];
    }
}

function Favoritos({
    songs = [],
    allSongs = [],
    loadError = "",
    isOpen = false,
    onOpen,
    onClose,
    activeTrackId = null,
    isPlaying = false,
    onPlaySong,
    onRemoveFavorite,
    onAddFavorite
}) {
    const [localFavIds, setLocalFavIds] = useState(() => new Set(readLocalFavIds()));

    useEffect(() => {
        const syncFavs = () => setLocalFavIds(new Set(readLocalFavIds()));
        window.addEventListener("storage", syncFavs);
        window.addEventListener("aethel:favorites-updated", syncFavs);
        return () => {
            window.removeEventListener("storage", syncFavs);
            window.removeEventListener("aethel:favorites-updated", syncFavs);
        };
    }, []);

    const pool = allSongs.length ? allSongs : songs;
    const mergedFavoritesMap = new Map();

    songs.forEach((song) => {
        mergedFavoritesMap.set(String(song.id), song);
    });

    localFavIds.forEach((idStr) => {
        if (!mergedFavoritesMap.has(idStr)) {
            const matched = pool.find((s) => String(s.id) === idStr);
            if (matched) {
                mergedFavoritesMap.set(idStr, matched);
            }
        }
    });

    const favoriteList = Array.from(mergedFavoritesMap.values());

    return (
        <section className="album-section favorites-section">
            <div className="section-title">
                <div>
                    <span className="section-label">COLECCIÓN ESPECIAL</span>
                    <h2>FAVORITAS</h2>
                </div>
                <span className="folder-counter">
                    {favoriteList.length} {favoriteList.length === 1 ? "canción" : "canciones"}
                </span>
            </div>

            <div className="favorites-clickable-wrapper">
                <div
                    className="favorite-card"
                    role="button"
                    tabIndex={0}
                    onClick={onOpen}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onOpen?.();
                        }
                    }}
                >
                    <div
                        className="favorite-image"
                        style={{ backgroundImage: `url(${favoritosIcon})` }}
                    >
                        <div className="favorite-overlay"></div>
                    </div>

                    <div className="favorite-info">
                        <span className="card-type">CARPETA DE FAVORITOS</span>
                        <h3>Canciones Favoritas</h3>
    
                        <span className="song-count">
                            {favoriteList.length} {favoriteList.length === 1 ? "canción" : "canciones"}
                        </span>
                    </div>
                </div>
            </div>

            {isOpen && (
                <ListaCanciones
                    isOpen={isOpen}
                    onClose={onClose}
                    title="Canciones Favoritas"
                    subtitle="FAVORITOS"
                    description="Tus canciones marcadas como favoritas."
                    coverImage={favoritosIcon}
                    isFavorites={true}
                    songs={favoriteList}
                    allLibrarySongs={pool}
                    loading={false}
                    error={loadError}
                    activeTrackId={activeTrackId}
                    isPlaying={isPlaying}
                    onPlaySong={onPlaySong}
                    onRemoveSong={onRemoveFavorite}
                    onAddExistingSong={onAddFavorite}
                />
            )}
        </section>
    );
}

export default Favoritos;