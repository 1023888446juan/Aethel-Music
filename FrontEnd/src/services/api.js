export const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const audioUrls = new Map();
const trackCoverUrls = new Map();
const effectAudioUrls = new Map();
let audioCacheGeneration = 0;

async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    const token = localStorage.getItem("aethel_access_token") || localStorage.getItem("token");
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
    let response;
    try { response = await fetch(`${API_URL}${path}`, { ...options, headers }); }
    catch { throw new Error("No se pudo conectar con la API."); }
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!response.ok) {
        const detail = data?.detail;
        const message = Array.isArray(detail) ? detail.map((item) => item.msg).join(". ") : detail;
        throw new Error(message || `Error HTTP ${response.status}`);
    }
    return data;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const api = {
    register: (payload) => request("/api/usuarios/registro", json("POST", payload)),
    profile: () => request("/api/usuarios/perfil"),
    updateProfilePhoto: (file) => {
        const form = new FormData();
        form.append("archivo", file);
        return request("/api/usuarios/perfil/foto", { method: "POST", body: form });
    },
    login: async (correo, password) => {
        const result = await request("/api/auth/login", json("POST", { correo, password }));
        localStorage.setItem("aethel_access_token", result.access_token);
        localStorage.setItem("token", result.access_token);
        localStorage.setItem("usuario", JSON.stringify(result.usuario));
        window.dispatchEvent(new Event("aethel-auth-change"));
        return result;
    },
    tracks: () => request("/api/pistas/"),
    favorites: () => request("/api/favoritos/"),
    addFavorite: (trackId) => request("/api/favoritos/", json("POST", { fk_id_pista: trackId })),
    removeFavoriteByTrack: (trackId) => request(`/api/favoritos/pista/${trackId}`, { method: "DELETE" }),
    playlists: () => request("/api/playlists/"),
    playlistTracks: (playlistId) => request(`/api/playlists/${playlistId}/pistas`),
    createPlaylist: (nombre) => request("/api/playlists/", json("POST", { nombre })),
    uploadPlaylistCover: (playlistId, file) => {
        const form = new FormData(); form.append("archivo", file);
        return request(`/api/playlists/${encodeURIComponent(playlistId)}/portada`, { method: "POST", body: form });
    },
    deletePlaylistCover: (playlistId) => request(`/api/playlists/${encodeURIComponent(playlistId)}/portada`, { method: "DELETE" }),
    playlistCoverUrl: async (playlistId) => {
        const token = localStorage.getItem("aethel_access_token") || localStorage.getItem("token");
        const response = await fetch(`${API_URL}/api/playlists/${encodeURIComponent(playlistId)}/portada`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (response.status === 404) return "";
        if (!response.ok) throw new Error("No se pudo cargar la portada del álbum.");
        return URL.createObjectURL(await response.blob());
    },
    updatePlaylist: (id, nombre) => request(`/api/playlists/${id}`, json("PUT", { nombre })),
    deletePlaylist: (id) => request(`/api/playlists/${id}`, { method: "DELETE" }),
    importTrack: (file) => {
        const form = new FormData(); form.append("archivo", file);
        return request("/api/pistas/importar", { method: "POST", body: form });
    },
    addPlaylistTrack: (playlistId, trackId) => request(`/api/playlists/${playlistId}/pistas`, json("POST", { fk_id_pista: trackId })),
    effects: () => request("/api/efectos/"),
    uploadEffect: (file) => {
        const form = new FormData(); form.append("archivo", file);
        return request("/api/efectos/importar", { method: "POST", body: form });
    },
    deckPads: (deck) => request(`/api/pads/deck/${deck}`),
    assignDeckPadEffect: (deck, padNumber, effectId) => request(`/api/pads/deck/${deck}/numero/${padNumber}/efecto/${effectId}`, { method: "PUT" }),
    clearDeckPadEffect: (deck, padNumber) => request(`/api/pads/deck/${deck}/numero/${padNumber}/efecto`, { method: "DELETE" })
};

export async function loadEffectAudioUrl(effectId) {
    const id = String(effectId);
    if (effectAudioUrls.has(id)) return effectAudioUrls.get(id);
    const cacheGeneration = audioCacheGeneration;
    const token = localStorage.getItem("aethel_access_token") || localStorage.getItem("token");
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    let response;
    try { response = await fetch(`${API_URL}/api/efectos/${encodeURIComponent(id)}/audio`, { headers }); }
    catch { throw new Error("No se pudo conectar con el servidor de efectos."); }
    if (!response.ok) throw new Error(`No se pudo cargar el efecto (${response.status}).`);
    const url = URL.createObjectURL(await response.blob());
    if (cacheGeneration !== audioCacheGeneration) {
        URL.revokeObjectURL(url);
        throw new Error("La sesión cambió durante la carga del efecto.");
    }
    effectAudioUrls.set(id, url);
    return url;
}

export async function loadTrackCoverUrl(trackId) {
    const id = String(trackId);
    if (trackCoverUrls.has(id)) return trackCoverUrls.get(id);
    const cacheGeneration = audioCacheGeneration;
    const token = localStorage.getItem("aethel_access_token") || localStorage.getItem("token");
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    let response;
    try { response = await fetch(`${API_URL}/api/pistas/${encodeURIComponent(id)}/cover`, { headers }); }
    catch { return ""; }
    if (response.status === 404) {
        trackCoverUrls.set(id, "");
        return "";
    }
    if (!response.ok) return "";
    const url = URL.createObjectURL(await response.blob());
    if (cacheGeneration !== audioCacheGeneration) {
        URL.revokeObjectURL(url);
        return "";
    }
    trackCoverUrls.set(id, url);
    return url;
}

export async function loadTrackAudioUrl(trackId) {
    const id = String(trackId);
    if (audioUrls.has(id)) return audioUrls.get(id);
    const cacheGeneration = audioCacheGeneration;
    const token = localStorage.getItem("aethel_access_token") || localStorage.getItem("token");
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    let response;
    try { response = await fetch(`${API_URL}/api/pistas/${encodeURIComponent(id)}/audio`, { headers }); }
    catch { throw new Error("No se pudo conectar con el servidor de audio."); }
    if (!response.ok) {
        let message = `No se pudo cargar el audio (${response.status}).`;
        try {
            const detail = (await response.json()).detail;
            if (Array.isArray(detail)) message = detail.map((item) => item?.msg || String(item)).join(". ");
            else if (typeof detail === "string") message = detail;
        } catch { /* Respuesta sin JSON */ }
        throw new Error(message);
    }
    const url = URL.createObjectURL(await response.blob());
    if (cacheGeneration !== audioCacheGeneration) {
        URL.revokeObjectURL(url);
        throw new Error("La sesión cambió durante la carga del audio.");
    }
    audioUrls.set(id, url);
    return url;
}

export async function obtenerUsuarios() {
    return request("/api/usuarios/perfil");
}

export async function loadProfilePhotoUrl() {
    const token = localStorage.getItem("aethel_access_token") || localStorage.getItem("token");
    if (!token) return "";

    let response;
    try {
        response = await fetch(`${API_URL}/api/usuarios/perfil/foto`, {
            headers: { Authorization: `Bearer ${token}` }
        });
    } catch {
        throw new Error("No se pudo conectar con la foto de perfil.");
    }

    if (response.status === 404) return "";
    if (!response.ok) throw new Error("No se pudo cargar la foto de perfil.");
    return URL.createObjectURL(await response.blob());
}

export function clearAudioCache() {
    audioCacheGeneration += 1;
    audioUrls.forEach((url) => URL.revokeObjectURL(url));
    audioUrls.clear();
    trackCoverUrls.forEach((url) => URL.revokeObjectURL(url));
    trackCoverUrls.clear();
    effectAudioUrls.forEach((url) => URL.revokeObjectURL(url));
    effectAudioUrls.clear();
}



