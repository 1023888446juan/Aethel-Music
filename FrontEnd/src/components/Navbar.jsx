import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "../styles/Navbar.css";

import configIcon from "../assets/img/navbar/config.png";
import musicIcon from "../assets/img/navbar/consol.png";
import homeIcon from "../assets/img/navbar/home.png";
import filesIcon from "../assets/img/navbar/carp.png";
import userIcon from "../assets/img/navbar/usuario.png";
import LogoEz from "../assets/img/logoblanco.png";
import { useLibrary } from "../hooks/useLibrary";

function haySesionActiva() {
  return Boolean(localStorage.getItem("aethel_access_token") || localStorage.getItem("token"));
}

const normalizeSearchText = (value) => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase();

function Navbar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isUserArea = ["/usuario", "/iniciar-sesion", "/registro", "/perfil"].includes(pathname);
  const [sesionActiva, setSesionActiva] = useState(haySesionActiva);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchRootRef = useRef(null);
  const searchInputRef = useRef(null);
  const { songs, loadingSongs } = useLibrary();
  const normalizedQuery = normalizeSearchText(searchQuery.trim());
  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    return songs.filter((song) =>
      normalizeSearchText(`${song.title} ${song.artist}`).includes(normalizedQuery)
    ).slice(0, 8);
  }, [songs, normalizedQuery]);

  useEffect(() => {
    const actualizarSesion = () => setSesionActiva(haySesionActiva());
    window.addEventListener("aethel-auth-change", actualizarSesion);
    window.addEventListener("storage", actualizarSesion);
    return () => {
      window.removeEventListener("aethel-auth-change", actualizarSesion);
      window.removeEventListener("storage", actualizarSesion);
    };
  }, []);

  useEffect(() => {
    if (!searchOpen) return undefined;
    searchInputRef.current?.focus();
    const closeOnOutsideClick = (event) => {
      if (!searchRootRef.current?.contains(event.target)) setSearchOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSearchOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [searchOpen]);

  const handleSelectSong = (song) => {
    window.dispatchEvent(new CustomEvent("aethel:request-playback", {
      detail: { song, meta: { queue: songs, queueLabel: "Biblioteca completa" } }
    }));
    setSearchOpen(false);
    setSearchQuery("");
  };

  return (
    <nav className="navbar">
      <button
        type="button"
        className={`navbar-logo ${pathname === "/" ? "is-active" : ""}`}
        aria-current={pathname === "/" ? "page" : undefined}
        title="Inicio"
        aria-label="Volver a la pantalla inicial"
        onClick={() => navigate("/")}
      >
        <img src={LogoEz} alt="" className="logo-navbar" />
      </button>

      <div className="navbar-search" ref={searchRootRef}>
        <button
          type="button"
          className={`navbar-search-toggle ${searchOpen ? "is-open" : ""}`}
          aria-label="Buscar canciones o artistas"
          aria-expanded={searchOpen}
          aria-controls="navbar-search-popover"
          title="Buscar música"
          onClick={() => setSearchOpen((open) => !open)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.8" cy="10.8" r="6.4" />
            <path d="m15.5 15.5 4.2 4.2" />
          </svg>
          <span>Buscar</span>
        </button>

        {searchOpen && (
          <div className="navbar-search-popover" id="navbar-search-popover">
            <label className="navbar-search-input-wrap">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="10.8" cy="10.8" r="6.4" />
                <path d="m15.5 15.5 4.2 4.2" />
              </svg>
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Canción o artista"
                aria-label="Buscar por canción o artista"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="navbar-search-clear"
                  aria-label="Borrar búsqueda"
                  onClick={() => setSearchQuery("")}
                >
                  ×
                </button>
              )}
            </label>

            <div className="navbar-search-results" role="listbox" aria-label="Coincidencias">
              {!normalizedQuery ? (
                <p className="navbar-search-hint">Escribe un nombre de canción o artista.</p>
              ) : loadingSongs ? (
                <p className="navbar-search-hint">Cargando biblioteca…</p>
              ) : searchResults.length ? (
                searchResults.map((song) => (
                  <button
                    type="button"
                    className="navbar-search-result"
                    role="option"
                    aria-selected="false"
                    key={song.id}
                    onClick={() => handleSelectSong(song)}
                  >
                    <span className="navbar-search-result-icon" aria-hidden="true">♪</span>
                    <span className="navbar-search-result-copy">
                      <span className="navbar-search-result-title">{song.title}</span>
                      <span className="navbar-search-result-artist">{song.artist}</span>
                    </span>
                    <span className="navbar-search-result-play" aria-hidden="true">▶</span>
                  </button>
                ))
              ) : (
                <p className="navbar-search-hint">No se encontraron coincidencias.</p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="navbar-buttons">
        <button className={`nav-button ${isUserArea ? "is-active" : ""}`} aria-current={isUserArea ? "page" : undefined} title={sesionActiva ? "Mi perfil" : "Usuario"} onClick={() => navigate(sesionActiva ? "/perfil" : "/usuario")}>
          <img src={userIcon} alt={sesionActiva ? "Mi perfil" : "Usuario"} />
        </button>
        <button className={`nav-button ${pathname === "/consol" ? "is-active" : ""}`} aria-current={pathname === "/consol" ? "page" : undefined} title="Música" onClick={() => navigate("/consol")}>
          <img src={musicIcon} alt="Consola" />
        </button>
        <button className={`nav-button ${pathname === "/home" ? "is-active" : ""}`} aria-current={pathname === "/home" ? "page" : undefined} title="Música" onClick={() => navigate("/home")}>
          <img src={homeIcon} alt="Inicio" />
        </button>
        <button className={`nav-button ${pathname === "/albumes" ? "is-active" : ""}`} aria-current={pathname === "/albumes" ? "page" : undefined} title="Álbumes" onClick={() => navigate("/albumes")}>
          <img src={filesIcon} alt="Álbumes" />
        </button>
        <button className={`nav-button ${pathname === "/config" ? "is-active" : ""}`} aria-current={pathname === "/config" ? "page" : undefined} title="Configuración" onClick={() => navigate("/config")}>
          <img src={configIcon} alt="Configuración" />
        </button>
      </div>
    </nav>
  );
}

export default Navbar;
