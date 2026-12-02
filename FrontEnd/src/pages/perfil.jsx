/* =========================================================
   1. IMPORTS, ESTADO Y EFECTOS
   ========================================================= */

import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/interfaces_navbar/perfil.css";
import { api, clearAudioCache, loadProfilePhotoUrl } from "../services/api";

const STORAGE_KEYS = {
    colorMode: "aethel_color_mode",
    textSize: "aethel_text_size",
    usuario: "usuario"
};

function Perfil() {
    const navigate = useNavigate();
    const avatarInputRef = useRef(null);
    const profilePhotoUrlRef = useRef("");
    const [photoError, setPhotoError] = useState("");

    const [colorMode, setColorMode] = useState(() => {
        const saved = localStorage.getItem(STORAGE_KEYS.colorMode);
        return saved === "light" || saved === "dark" ? saved : "dark";
    });

    const [textSize, setTextSize] = useState(() => {
        const saved = Number(localStorage.getItem(STORAGE_KEYS.textSize));
        return saved >= 80 && saved <= 130 ? saved : 100;
    });

    const [usuario, setUsuario] = useState({
        nombre: "",
        correo: "",
        foto: ""
    });

    const textScale = textSize / 100;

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

    useEffect(() => {
        let active = true;
        let cachedUser = {};
        try {
            cachedUser = JSON.parse(localStorage.getItem(STORAGE_KEYS.usuario) || "{}");
            setUsuario({
                nombre: cachedUser.nombre_usuario || cachedUser.nombre || "",
                correo: cachedUser.correo_usuario || cachedUser.correo || "",
                foto: cachedUser.foto || ""
            });
        } catch {
            cachedUser = {};
        }

        const loadProfile = async () => {
            try {
                let profile = await api.profile();

                // Migra la foto local de una sesión anterior si todavía no existe en el servidor.
                if (!profile.foto_perfil_tipo && !profile.ruta_foto_perfil && cachedUser.foto?.startsWith("data:image/")) {
                    const imageBlob = await (await fetch(cachedUser.foto)).blob();
                    const extension = imageBlob.type.split("/")[1] || "png";
                    await api.updateProfilePhoto(new File([imageBlob], `avatar.${extension}`, { type: imageBlob.type }));
                    profile = await api.profile();
                }

                const photoUrl = profile.foto_perfil_tipo || profile.ruta_foto_perfil ? await loadProfilePhotoUrl() : "";
                if (!active) {
                    if (photoUrl) URL.revokeObjectURL(photoUrl);
                    return;
                }

                profilePhotoUrlRef.current = photoUrl;
                setUsuario({
                    nombre: profile.nombre || "",
                    correo: profile.correo || "",
                    foto: photoUrl
                });
                localStorage.setItem(STORAGE_KEYS.usuario, JSON.stringify(profile));
            } catch (error) {
                console.error("No se pudo cargar el perfil desde el servidor:", error);
            }
        };

        loadProfile();
        return () => {
            active = false;
            if (profilePhotoUrlRef.current) URL.revokeObjectURL(profilePhotoUrlRef.current);
            profilePhotoUrlRef.current = "";
        };
    }, []);


    /* =========================================================
       2. HANDLERS
       ========================================================= */

    const handleOpenAvatarPicker = () => {
        avatarInputRef.current?.click();
    };

    const handleAvatarChange = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file || !file.type.startsWith("image/")) return;

        setPhotoError("");
        try {
            const savedPhoto = await api.updateProfilePhoto(file);
            const nextPhoto = await loadProfilePhotoUrl();
            if (!nextPhoto) throw new Error("No se pudo mostrar la foto guardada.");

            const previousPhoto = profilePhotoUrlRef.current;
            profilePhotoUrlRef.current = nextPhoto;
            setUsuario((prev) => ({ ...prev, foto: nextPhoto }));

            const savedUser = JSON.parse(localStorage.getItem(STORAGE_KEYS.usuario) || "{}");
            delete savedUser.foto;
            delete savedUser.foto_perfil;
            savedUser.ruta_foto_perfil = savedPhoto.ruta_foto_perfil;
            savedUser.foto_perfil_tipo = savedPhoto.foto_perfil_tipo;
            localStorage.setItem(STORAGE_KEYS.usuario, JSON.stringify(savedUser));

            if (previousPhoto.startsWith("blob:")) URL.revokeObjectURL(previousPhoto);
        } catch (error) {
            console.error("Error al guardar la foto de perfil:", error);
            setPhotoError(error.message || "No se pudo guardar la foto de perfil.");
        }
    };

    const handleCerrarSesion = () => {
        window.dispatchEvent(new Event("aethel:logout"));
        clearAudioCache();

        [
            "token",
            "aethel_access_token",
            STORAGE_KEYS.usuario,
            "aethel_favorites_v1",
            "aethel_playlist_tracks_v1",
            "aethel_album_covers_v1",
            "aethel_playback_state_v1"
        ].forEach((key) => localStorage.removeItem(key));
        ["token", "aethel_access_token", STORAGE_KEYS.usuario].forEach((key) =>
            sessionStorage.removeItem(key)
        );

        if (profilePhotoUrlRef.current.startsWith("blob:")) {
            URL.revokeObjectURL(profilePhotoUrlRef.current);
        }
        profilePhotoUrlRef.current = "";
        window.dispatchEvent(new Event("aethel:playlists-updated"));
        window.dispatchEvent(new CustomEvent("aethel:playback-updated", { detail: null }));
        window.dispatchEvent(new Event("aethel-auth-change"));
        navigate("/usuario");
    };


    /* =========================================================
       3. RENDER PRINCIPAL
       ========================================================= */

    return (
        <div
            className="perfil-container"
            data-theme={colorMode}
            style={{ "--cfg-text-scale": textScale }}
        >

            <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="perfil-file-input"
                onChange={handleAvatarChange}
            />

            <div className="perfil-content">

                <span className="perfil-subtitle">
                    AETHEL MUSIC
                </span>

                <h1>MI PERFIL</h1>

                <div className="perfil-card">

                    <div className="perfil-avatar-wrapper">

                        <div className="perfil-foto">

                            {usuario.foto ? (
                                <img
                                    src={usuario.foto}
                                    alt="Foto de perfil"
                                />
                            ) : (
                                <span>
                                    {usuario.nombre
                                        ? usuario.nombre.charAt(0).toUpperCase()
                                        : "U"
                                    }
                                </span>
                            )}

                        </div>

                        <button
                            type="button"
                            className="perfil-edit-pencil"
                            onClick={handleOpenAvatarPicker}
                            title="Cambiar foto de perfil"
                            aria-label="Cambiar foto de perfil"
                        >
                            ✎
                        </button>

                    </div>

                    {photoError && <p className="perfil-photo-error" role="alert">{photoError}</p>}

                    <div className="perfil-identity">

                        <h2>
                            {usuario.nombre || "Usuario"}
                        </h2>

                        <span className="perfil-status-pill">
                            CUENTA ACTIVA
                        </span>

                    </div>

                    <div className="perfil-datos">

                        <div className="perfil-dato">

                            <span className="perfil-label">
                                CORREO ELECTRÓNICO
                            </span>

                            <p>
                                {usuario.correo || "Sin correo registrado"}
                            </p>

                        </div>

                    </div>

                    <button
                        type="button"
                        className="perfil-logout"
                        onClick={handleCerrarSesion}
                    >
                        CERRAR SESIÓN
                    </button>

                </div>

            </div>

        </div>
    );
}

export default Perfil;


