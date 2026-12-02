// FrontEnd/src/components/albumes/listadeAlbums.jsx
import { useState } from "react";

import albumTexture from "../../assets/img/Albumes/Album.png";
import moreIcon from "../../assets/img/Albumes/more.png";

import ConfiguracionDelAlbum from "./configuraciondelAlbum";
import ListaCanciones from "./listacanciones";

function ListaDeAlbums({
    albums = [],
    allSongs = [],
    albumTracksMap = {},
    loadingTracks = false,
    tracksError = "",
    activeTrackId = null,
    isPlaying = false,
    onCreate,
    onDelete,
    onUpdate,
    onSelectAlbum,
    onOpenAlbumSongs,
    onPlaySong,
    onRemoveSongFromAlbum,
    onAddSongToAlbum,
    onUploadToAlbum
}) {
    const [albumConfigurando, setAlbumConfigurando] = useState(null);
    const [albumAbierto, setAlbumAbierto] = useState(null);

    const abrirListaDeCanciones = (album) => {
        setAlbumAbierto(album);
        onSelectAlbum?.(album);
        onOpenAlbumSongs?.(album);
    };

    const abrirConfiguracion = (event, album) => {
        event.preventDefault();
        event.stopPropagation();
        setAlbumConfigurando(album);
    };

    const cerrarConfiguracion = () => {
        setAlbumConfigurando(null);
    };

    const albumAbiertoActualizado = albumAbierto
        ? albums.find((a) => String(a.id) === String(albumAbierto.id)) || albumAbierto
        : null;

    const cancionesDelAlbumAbierto = albumAbiertoActualizado
        ? albumTracksMap[String(albumAbiertoActualizado.id)] || []
        : [];

    return (
        <section className="album-section folders-section">
            <div className="section-title">
                <div>
                    <span className="section-label">TU MÚSICA</span>
                    <h2>ÁLBUMES</h2>
                </div>

                <span className="folder-counter">
                    {albums.length} {albums.length === 1 ? "álbum" : "álbumes"}
                </span>
            </div>

            <div className="albums-grid">
                {albums.map((album) => {
                    const count =
                        albumTracksMap[String(album.id)]?.length ?? album.songs ?? 0;

                    return (
                        <article
                            className="album-card"
                            key={album.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => abrirListaDeCanciones(album)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    abrirListaDeCanciones(album);
                                }
                            }}
                        >
                            <div
                                className="album-image"
                                style={{
                                    backgroundImage: `url(${album.texture || albumTexture})`
                                }}
                            >
                                <div className="album-image-overlay"></div>

                                <span className="folder-symbol">♪</span>

                                <button
                                    type="button"
                                    className="album-more-button"
                                    onClick={(e) => abrirConfiguracion(e, album)}
                                    title="Configuración de playlist"
                                    aria-label={`Configuración de ${album.name}`}
                                >
                                    <img src={moreIcon} alt="Más opciones" />
                                </button>
                            </div>

                            <div className="album-card-info">
                                <span className="card-type">PLAYLIST</span>
                                <h3>{album.name}</h3>
                                <p>{album.description || "Playlist personal"}</p>
                                <span className="song-count">
                                    {count} {count === 1 ? "canción" : "canciones"}
                                </span>
                            </div>
                        </article>
                    );
                })}

                <button
                    type="button"
                    className="new-album-card"
                    onClick={onCreate}
                >
                    <span className="new-album-plus">+</span>
                    <span className="new-album-title">NUEVO ÁLBUM</span>
                    <span className="new-album-text">Organiza tus canciones</span>
                </button>
            </div>

            {albumAbiertoActualizado && (
                <ListaCanciones
                    isOpen={Boolean(albumAbiertoActualizado)}
                    onClose={() => setAlbumAbierto(null)}
                    title={albumAbiertoActualizado.name}
                    subtitle="PLAYLIST PERSONAL"
                    description={
                        albumAbiertoActualizado.description || "Canciones guardadas en esta lista."
                    }
                    coverImage={albumAbiertoActualizado.texture || albumTexture}
                    isFavorites={false}
                    songs={cancionesDelAlbumAbierto}
                    allLibrarySongs={allSongs}
                    loading={loadingTracks}
                    error={tracksError}
                    activeTrackId={activeTrackId}
                    isPlaying={isPlaying}
                    onPlaySong={(song) => onPlaySong?.(song, {
                        queue: cancionesDelAlbumAbierto,
                        queueLabel: `Álbum: ${albumAbiertoActualizado.name}`
                    })}
                    onPlayAll={() => {
                        if (cancionesDelAlbumAbierto.length) {
                            onPlaySong?.(cancionesDelAlbumAbierto[0], {
                                queue: cancionesDelAlbumAbierto,
                                queueLabel: `Álbum: ${albumAbiertoActualizado.name}`
                            });
                        }
                    }}
                    onRemoveSong={(song) =>
                        onRemoveSongFromAlbum?.(albumAbiertoActualizado.id, song)
                    }
                    onAddExistingSong={(song) =>
                        onAddSongToAlbum?.(albumAbiertoActualizado.id, song)
                    }
                    onUploadToCollection={() => onUploadToAlbum?.(albumAbiertoActualizado)}
                />
            )}

            {albumConfigurando && (
                <ConfiguracionDelAlbum
                    album={{
                        ...albumConfigurando,
                        songs:
                            albumTracksMap[String(albumConfigurando.id)]?.length ??
                            albumConfigurando.songs ??
                            0
                    }}
                    onClose={cerrarConfiguracion}
                    onUpdate={async (updatedAlbum) => {
                        await onUpdate?.(updatedAlbum);
                        cerrarConfiguracion();
                    }}
                    onDelete={(albumId) => {
                        if (String(albumAbierto?.id) === String(albumId)) {
                            setAlbumAbierto(null);
                        }
                        onDelete?.(albumId);
                        cerrarConfiguracion();
                    }}
                />
            )}
        </section>
    );
}

export default ListaDeAlbums;
