import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../services/api";

export function useLibrary() {
    const [songs, setSongs] = useState([]);
    const [loadingSongs, setLoadingSongs] = useState(true);
    const [libraryError, setLibraryError] = useState("");
    const requestIdRef = useRef(0);

    const refreshSongs = useCallback(async () => {
        const requestId = ++requestIdRef.current;
        setLoadingSongs(true);
        try {
            const tracks = await api.tracks();
            if (requestId !== requestIdRef.current) return;
            setSongs(tracks.map((track) => ({
                id: track.id_pista,
                title: track.titulo,
                artist: track.artista || "Artista desconocido",
                genre: "Todas",
                duration: Number(track.duracion) || 0,
                format: track.formato,
                path: track.ruta_archivo,
                hasCover: Boolean(track.portada_tipo || track.ruta_portada),
                audioUrl: ""
            })));
            setLibraryError("");
        } catch (error) {
            if (requestId === requestIdRef.current) {
                setLibraryError(error.message || "No se pudo cargar la biblioteca.");
            }
        } finally {
            if (requestId === requestIdRef.current) setLoadingSongs(false);
        }
    }, []);

    useEffect(() => {
        const syncLibraryWithSession = () => {
            const hasSession = Boolean(
                localStorage.getItem("aethel_access_token") || localStorage.getItem("token")
            );
            if (hasSession) {
                refreshSongs();
            } else {
                requestIdRef.current += 1;
                setSongs([]);
                setLibraryError("");
                setLoadingSongs(false);
            }
        };

        syncLibraryWithSession();
        window.addEventListener("aethel-auth-change", syncLibraryWithSession);
        return () => window.removeEventListener("aethel-auth-change", syncLibraryWithSession);
    }, [refreshSongs]);

    return { songs, loadingSongs, libraryError, refreshSongs };
}
