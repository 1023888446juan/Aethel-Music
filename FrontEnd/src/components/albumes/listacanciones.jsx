import { useMemo, useState } from "react";
import albumTexture from "../../assets/img/Albumes/Album.png";
import playIcon from "../../assets/img/reproductor_icons/play.png";
import pauseIcon from "../../assets/img/reproductor_icons/pausa.png";

function ListaCanciones({
    isOpen = false,
    onClose,
    title = "Playlist",
    subtitle = "PLAYLIST PERSONAL",
    description = "",
    coverImage = albumTexture,
    isFavorites = false,
    songs = [],
    allLibrarySongs = [],
    loading = false,
    error = "",
    activeTrackId = null,
    isPlaying = false,
    onPlaySong,
    onPlayAll,
    onRemoveSong,
    onAddExistingSong,
    onUploadToCollection
}) {
    const [searchQuery, setSearchQuery] = useState("");
    const [showAddPicker, setShowAddPicker] = useState(false);

    const filteredSongs = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return songs;
        return songs.filter((song) => {
            const t = String(song.title ?? song.titulo ?? "").toLowerCase();
            const a = String(song.artist ?? song.artista ?? "").toLowerCase();
            return t.includes(q) || a.includes(q);
        });
    }, [songs, searchQuery]);

    const availableToAdd = useMemo(() => {
        const currentIds = new Set(songs.map((s) => String(s.id)));
        return allLibrarySongs.filter((s) => !currentIds.has(String(s.id)));
    }, [songs, allLibrarySongs]);

    if (!isOpen) return null;

    return (
        <div
            className="album-modal-backdrop"
            role="presentation"
            onClick={onClose}
        >
            <div
                className="album-modal-card album-songs-modal"
                role="dialog"
                aria-modal="true"
                aria-label={title}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="album-songs-modal-top">
                    <div className="album-songs-cover-wrap">
                        <img
                            src={coverImage || albumTexture}
                            alt={title}
                            className="album-songs-cover"
                        />
                    </div>

                    <div className="album-songs-meta">
                        <span className="album-modal-eyebrow">{subtitle}</span>
                        <h3>{title}</h3>
                        <p>{description}</p>
                        <span className="album-song-count">
                            {songs.length} {songs.length === 1 ? "canción" : "canciones"}
                        </span>
                    </div>

                    <button
                        type="button"
                        className="album-modal-close"
                        onClick={onClose}
                        aria-label="Cerrar lista de canciones"
                    >
                        ×
                    </button>
                </div>

                <div className="album-songs-toolbar">
                    <input
                        type="text"
                        className="album-search-input"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Buscar canción o artista..."
                    />

                    <div className="album-songs-toolbar-actions">
                        {typeof onPlayAll === "function" && (
                            <button
                                type="button"
                                className="album-primary-action-btn"
                                disabled={loading || songs.length === 0}
                                onClick={onPlayAll}
                            >
                                ▶ Reproducir álbum
                            </button>
                        )}
                        {typeof onAddExistingSong === "function" && (
                            <button
                                type="button"
                                className="album-secondary-action-btn"
                                onClick={() => setShowAddPicker((prev) => !prev)}
                            >
                                {showAddPicker ? "Ocultar biblioteca" : "+ Agregar canción"}
                            </button>
                        )}

                        {!isFavorites && typeof onUploadToCollection === "function" && (
                            <button
                                type="button"
                                className="album-primary-action-btn"
                                onClick={onUploadToCollection}
                            >
                                ↑ Subir archivo
                            </button>
                        )}
                    </div>
                </div>

                {showAddPicker && (
                    <div className="album-picker-box">
                        <span className="album-picker-title">
                            Agregar desde tu biblioteca ({availableToAdd.length} disponibles)
                        </span>
                        {availableToAdd.length === 0 ? (
                            <p className="album-picker-empty">
                                Ya agregaste todas las canciones disponibles de tu biblioteca.
                            </p>
                        ) : (
                            <div className="album-picker-list">
                                {availableToAdd.map((song) => (
                                    <div key={song.id} className="album-picker-item">
                                        <div>
                                            <strong>{song.title}</strong>
                                            <span>{song.artist || "Artista desconocido"}</span>
                                        </div>
                                        <button
                                            type="button"
                                            className="album-picker-add-btn"
                                            onClick={() => onAddExistingSong?.(song)}
                                        >
                                            Agregar
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                <div className="album-songs-list">
                    {loading && <p className="album-status-msg">Cargando canciones...</p>}
                    {!loading && error && (
                        <p className="album-error-text" role="alert">
                            {error}
                        </p>
                    )}
                    {!loading && !error && filteredSongs.length === 0 && (
                        <p className="album-status-msg">
                            {songs.length === 0
                                ? "Aún no hay canciones en esta sección."
                                : "No se encontraron canciones con ese filtro."}
                        </p>
                    )}

                    {filteredSongs.map((song, index) => {
                        const isCurrent = String(activeTrackId) === String(song.id);
                        const songPlaying = isCurrent && isPlaying;

                        return (
                            <div
                                key={song.id}
                                className={`album-track-row ${isCurrent ? "is-active" : ""}`}
                            >
                                <button
                                    type="button"
                                    className={`album-track-play-btn ${
                                        songPlaying ? "is-playing" : ""
                                    }`}
                                    onClick={() => onPlaySong?.(song)}
                                    aria-label={songPlaying ? "Pausar" : "Reproducir"}
                                >
                                    <img
                                        src={songPlaying ? pauseIcon : playIcon}
                                        alt={songPlaying ? "Pausar" : "Reproducir"}
                                    />
                                </button>

                                <span className="album-track-index">{index + 1}</span>

                                <div
                                    className="album-track-info"
                                    onClick={() => onPlaySong?.(song)}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            onPlaySong?.(song);
                                        }
                                    }}
                                >
                                    <span className="album-track-title">{song.title}</span>
                                    <span className="album-track-artist">
                                        {song.artist || "Artista desconocido"}
                                    </span>
                                </div>

                                {typeof onRemoveSong === "function" && (
                                    <button
                                        type="button"
                                        className="album-track-remove-btn"
                                        onClick={() => onRemoveSong(song)}
                                        title={
                                            isFavorites
                                                ? "Quitar de favoritos"
                                                : "Quitar de la playlist"
                                        }
                                    >
                                        ×
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

export default ListaCanciones;

