// FrontEnd/src/components/albumes/seleccionar.jsx
import { useEffect, useRef } from "react";
import albumTexture from "../../assets/img/Albumes/Album.png";

function SeleccionarPlaylistMenu({
    isOpen = false,
    albums = [],
    selectedAlbumId = null,
    onSelectAlbum,
    onCreateNewPlaylist,
    onClose
}) {
    const menuRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;

        const handleOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                if (!event.target.closest(".upload-music-button")) {
                    onClose?.();
                }
            }
        };

        const handleEscape = (event) => {
            if (event.key === "Escape") onClose?.();
        };

        const timerId = window.setTimeout(() => {
            document.addEventListener("click", handleOutside);
        }, 0);
        document.addEventListener("keydown", handleEscape);

        return () => {
            window.clearTimeout(timerId);
            document.removeEventListener("click", handleOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            ref={menuRef}
            className="upload-playlist-menu"
            role="menu"
            aria-label="Seleccionar playlist para subir música"
            onClick={(e) => e.stopPropagation()}
        >
            <div className="upload-playlist-menu-header">
                <span>SELECCIONA UNA PLAYLIST</span>
            </div>

            {albums.length === 0 ? (
                <div className="upload-playlist-empty">
                    <p>No tienes playlists creadas aún.</p>
                    <button
                        type="button"
                        className="upload-playlist-create-btn"
                        onClick={() => {
                            onClose?.();
                            onCreateNewPlaylist?.();
                        }}
                    >
                        + Crear primera playlist
                    </button>
                </div>
            ) : (
                <div className="upload-playlist-list">
                    {albums.map((album) => {
                        const isSelected = String(album.id) === String(selectedAlbumId);
                        return (
                            <button
                                key={album.id}
                                type="button"
                                role="menuitem"
                                className={`upload-playlist-item ${isSelected ? "is-selected" : ""}`}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectAlbum?.(album);
                                }}
                            >
                                <img
                                    src={album.texture || albumTexture}
                                    alt={album.name}
                                    className="upload-playlist-thumb"
                                />
                                <div className="upload-playlist-item-info">
                                    <strong>{album.name}</strong>
                                    <span>{album.songs ?? 0} {Number(album.songs) === 1 ? "canción" : "canciones"}</span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default SeleccionarPlaylistMenu;