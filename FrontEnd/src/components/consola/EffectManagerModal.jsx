import { useEffect, useRef, useState } from "react";
import "../../styles/interfaces_navbar/consol.css";

function EffectManagerModal({
    deck,
    pads = [],
    effects = [],
    initialTargetPad = null,
    onAssign,
    onClear,
    onUpload,
    onClose
}) {
    const [targetPad, setTargetPad] = useState(initialTargetPad);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const fileRef = useRef(null);

    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.key === "Escape" && !busy) onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [busy, onClose]);

    const selectTarget = (number) => {
        setTargetPad(number);
        setError("");
    };

    const assign = async (effect) => {
        if (!targetPad || busy) return;
        setBusy(true);
        setError("");
        try {
            await onAssign(deck, targetPad, effect);
        } catch (assignError) {
            setError(assignError.message || "No se pudo asignar el efecto.");
        } finally {
            setBusy(false);
        }
    };

    const clear = async (number) => {
        setBusy(true);
        setError("");
        try {
            await onClear(deck, number);
        } catch (clearError) {
            setError(clearError.message || "No se pudo retirar el efecto del pad.");
        } finally {
            setBusy(false);
        }
    };

    const upload = async (file) => {
        if (!file) return;
        setBusy(true);
        setError("");
        try {
            await onUpload(deck, file, targetPad);
        } catch (uploadError) {
            setError(uploadError.message || "No se pudo guardar el archivo de efecto.");
        } finally {
            setBusy(false);
            if (fileRef.current) fileRef.current.value = "";
        }
    };

    return (
        <div
            className="effect-manager-backdrop"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !busy) onClose();
            }}
        >
            <section className="effect-manager-modal" role="dialog" aria-modal="true" aria-labelledby="effect-manager-title">
                <header className="effect-manager-header">
                    <div>
                        <span className="effect-manager-eyebrow">AETHEL MUSIC · CONSOLA</span>
                        <h2 id="effect-manager-title">Efectos de Deck {deck}</h2>
                        <p>Asigna un sonido a cada pad. Puedes cambiarlo cuando quieras.</p>
                    </div>
                    <button type="button" className="effect-manager-close" onClick={onClose} disabled={busy} aria-label="Cerrar">×</button>
                </header>

                <div className="effect-manager-content">
                    <div className="effect-manager-pad-grid">
                        {Array.from({ length: 6 }, (_, index) => {
                            const number = index + 1;
                            const pad = pads.find((item) => Number(item.numero_pad ?? item.number ?? item.id) === number);
                            const effectId = pad?.fk_id_efecto ?? pad?.effectId ?? null;
                            const effect = effects.find((item) => String(item.id_efecto ?? item.id) === String(effectId));
                            const isTarget = targetPad === number;
                            return (
                                <article className={`effect-manager-pad ${isTarget ? "is-target" : ""}`} key={number}>
                                    <span className="effect-manager-pad-number">PAD {number}</span>
                                    <strong title={effect?.nombre ?? effect?.name ?? "Sin efecto"}>
                                        {effect?.nombre ?? effect?.name ?? "Sin efecto"}
                                    </strong>
                                    <div className="effect-manager-pad-actions">
                                        <button type="button" onClick={() => selectTarget(number)} disabled={busy}>
                                            {effect ? "Intercambiar" : "Añadir"}
                                        </button>
                                        {effect && <button type="button" className="effect-manager-clear" onClick={() => clear(number)} disabled={busy}>Quitar</button>}
                                    </div>
                                </article>
                            );
                        })}
                    </div>

                    <aside className="effect-manager-library">
                        <div className="effect-manager-library-heading">
                            <div>
                                <span className="effect-manager-eyebrow">BIBLIOTECA DE SONIDOS</span>
                                <h3>{targetPad ? `Para PAD ${targetPad}` : "Elige un pad"}</h3>
                            </div>
                            <button type="button" className="effect-manager-upload" onClick={() => fileRef.current?.click()} disabled={busy}>
                                + Importar
                            </button>
                            <input ref={fileRef} type="file" accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac" hidden onChange={(event) => upload(event.target.files?.[0])} />
                        </div>
                        {!targetPad && <p className="effect-manager-hint">Pulsa Añadir o Intercambiar en un pad para elegir un sonido.</p>}
                        {targetPad && effects.length === 0 && <p className="effect-manager-hint">Aún no tienes efectos. Importa un audio para guardarlo en tu biblioteca.</p>}
                        {targetPad && effects.length > 0 && (
                            <div className="effect-manager-effect-list">
                                {effects.map((effect) => (
                                    <button
                                        type="button"
                                        key={effect.id_efecto ?? effect.id}
                                        className="effect-manager-effect-option"
                                        onClick={() => assign(effect)}
                                        disabled={busy}
                                    >
                                        <span className="effect-manager-effect-icon">♫</span>
                                        <span className="effect-manager-effect-name">{effect.nombre ?? effect.name ?? `Efecto ${effect.id_efecto ?? effect.id}`}</span>
                                        <span className="effect-manager-effect-use">Usar</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </aside>
                </div>

                {error && <p className="effect-manager-error" role="alert">{error}</p>}
                <footer className="effect-manager-footer">
                    <span>{busy ? "Guardando cambios…" : `${effects.length} efecto${effects.length === 1 ? "" : "s"} disponible${effects.length === 1 ? "" : "s"}`}</span>
                    <button type="button" onClick={onClose} disabled={busy}>Listo</button>
                </footer>
            </section>
        </div>
    );
}

export default EffectManagerModal;
