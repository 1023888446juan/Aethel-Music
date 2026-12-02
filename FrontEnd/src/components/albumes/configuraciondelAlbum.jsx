import { useEffect, useState } from "react";
import albumTexture from "../../assets/img/Albumes/Album.png";
import { api } from "../../services/api";

function ConfiguracionDelAlbum({ album, onClose, onUpdate, onDelete }) {
    const [name, setName] = useState(album?.name || "");
    const [description, setDescription] = useState(album?.description || "Playlist personal");
    const [texture, setTexture] = useState(album?.texture || albumTexture);
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [confirmDelete, setConfirmDelete] = useState(false);

    useEffect(() => {
        setName(album?.name || "");
        setDescription(album?.description || "Playlist personal");
        setTexture(album?.texture || albumTexture);
        setErrorMsg("");
        setConfirmDelete(false);
    }, [album]);

    if (!album) return null;

    const handleCoverFile = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                setTexture(reader.result);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSave = async (event) => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) {
            setErrorMsg("El nombre de la playlist no puede estar vacío.");
            return;
        }

        setSaving(true);
        setErrorMsg("");
        try {
            await onUpdate?.({
                ...album,
                name: trimmed,
                description: description.trim() || "Playlist personal",
                texture
            });
            onClose?.();
        } catch (err) {
            setErrorMsg(err?.message || "No se pudo guardar la configuración.");
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteAlbum = async () => {
        setSaving(true);
        setErrorMsg("");
        try {
            if (typeof api.deletePlaylist === "function") {
                await api.deletePlaylist(album.id);
            }
            onDelete?.(album.id);
            onClose?.();
        } catch (err) {
            setErrorMsg(err?.message || "No se pudo eliminar la playlist.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div
            className="album-modal-backdrop"
            role="presentation"
            onClick={onClose}
        >
            <div
                className="album-modal-card album-config-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Configuración de playlist"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="album-modal-header">
                    <div className="album-modal-heading">
                        <span className="album-modal-eyebrow">CONFIGURACIÓN</span>
                        <h3>Álbum</h3>
                        <p className="album-modal-album-name">{album.name}</p>
                    </div>
                    <button
                        type="button"
                        className="album-modal-close"
                        onClick={onClose}
                        aria-label="Cerrar configuración"
                    >
                        ×
                    </button>
                </div>

                <form onSubmit={handleSave} className="album-config-form">
                    <div className="album-config-preview-row">
                        <img
                            src={texture || albumTexture}
                            alt={name || "Portada"}
                            className="album-config-preview"
                        />
                        <label className="album-upload-cover-btn">
                            Cambiar portada
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleCoverFile}
                                style={{ display: "none" }}
                            />
                        </label>
                    </div>

                    <label className="album-field-label">
                        Nombre de la playlist
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Nombre de tu playlist"
                            maxLength={80}
                        />
                    </label>

                    <label className="album-field-label">
                        Descripción
                        <input
                            type="text"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Playlist personal"
                            maxLength={140}
                        />
                    </label>

                    {errorMsg && <p className="album-error-text">{errorMsg}</p>}

                    <div className="album-modal-actions">
                        {!confirmDelete ? (
                            <button
                                type="button"
                                className="album-delete-btn"
                                disabled={saving}
                                onClick={() => setConfirmDelete(true)}
                            >
                                Eliminar playlist
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="album-delete-confirm-btn"
                                disabled={saving}
                                onClick={handleDeleteAlbum}
                            >
                                Confirmar eliminación
                            </button>
                        )}

                        <div className="album-save-group">
                            <button
                                type="button"
                                className="album-cancel-btn"
                                onClick={onClose}
                                disabled={saving}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="album-save-btn"
                                disabled={saving}
                            >
                                {saving ? "Guardando..." : "Guardar cambios"}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default ConfiguracionDelAlbum;
