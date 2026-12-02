import { useState } from "react";
import albumTexture from "../../assets/img/Albumes/Album.png";

function CrearAlbum({ onClose, onCreate }) {
    const [tituloAlbum, setTituloAlbum] = useState("");
    const [texture, setTexture] = useState(albumTexture);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleCoverChange = (event) => {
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

    const handleSubmit = async (event) => {
        event.preventDefault();
        const trimmed = tituloAlbum.trim();
        if (!trimmed) {
            setError("Escribe un nombre para tu nueva playlist.");
            return;
        }
        setSubmitting(true);
        setError("");
        try {
            await onCreate?.({
                titulo_album: trimmed,
                texture
            });
        } catch (err) {
            setError(err?.message || "No se pudo crear la playlist.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            className="album-modal-backdrop"
            role="presentation"
            onClick={onClose}
        >
            <div
                className="album-modal-card album-create-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Crear nueva playlist"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="album-modal-header">
                    <div>
                        <span className="album-modal-eyebrow">NUEVA COLECCIÓN</span>
                        <h3>CREAR PLAYLIST</h3>
                    </div>
                    <button
                        type="button"
                        className="album-modal-close"
                        onClick={onClose}
                        aria-label="Cerrar ventana"
                    >
                        ×
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="album-config-form">
                    <div className="album-config-preview-row">
                        <img
                            src={texture || albumTexture}
                            alt="Portada de playlist"
                            className="album-config-preview"
                        />
                        <label className="album-upload-cover-btn">
                            Elegir portada
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleCoverChange}
                                style={{ display: "none" }}
                            />
                        </label>
                    </div>

                    <label className="album-field-label">
                        Nombre de la playlist
                        <input
                            type="text"
                            value={tituloAlbum}
                            onChange={(e) => setTituloAlbum(e.target.value)}
                            placeholder="Ej. Synthwave, Gym, Chill..."
                            maxLength={80}
                            autoFocus
                        />
                    </label>

                    {error && <p className="album-error-text">{error}</p>}

                    <div className="album-modal-actions">
                        <button
                            type="button"
                            className="album-cancel-btn"
                            onClick={onClose}
                            disabled={submitting}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className="album-save-btn"
                            disabled={submitting}
                        >
                            {submitting ? "Creando..." : "Crear playlist"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default CrearAlbum;
