from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session

from db.database import get_db
from Core.dependencies import get_current_user
from Core.config import settings
from Models.playlist import Playlist
from Utils.audio_validator import validar_imagen

from Schemas.playlist import PlaylistCreate, PlaylistUpdate, PlaylistResponse

from Controllers.playlist_controller import (
    crear_playlist_controller,
    obtener_playlists_usuario_controller,
    obtener_playlist_controller,
    actualizar_playlist_controller,
    eliminar_playlist_controller
)


router = APIRouter(
    prefix="/api/playlists",
    tags=["Playlists"]
)


# =============================================================
# CREATE PLAYLIST
# =============================================================

@router.post("/")
def crear_playlist(
    datos: PlaylistCreate,
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return crear_playlist_controller(
        db,
        datos,
        usuario_actual.id_usuario
    )


# =============================================================
# GET USER PLAYLISTS
# =============================================================

@router.get("/", response_model=list[PlaylistResponse])
def listar_playlists(
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return obtener_playlists_usuario_controller(
        db,
        usuario_actual.id_usuario
    )


# =============================================================
# GET PLAYLIST BY ID
# =============================================================

@router.get("/{id_playlist}")
def obtener_playlist(
    id_playlist: int,
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return obtener_playlist_controller(
        db,
        id_playlist,
        usuario_actual.id_usuario
    )


# =============================================================
# UPDATE PLAYLIST
# =============================================================

@router.put("/{id_playlist}")
def actualizar_playlist(
    id_playlist: int,
    datos: PlaylistUpdate,
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return actualizar_playlist_controller(
        db,
        id_playlist,
        datos,
        usuario_actual.id_usuario
    )


# =============================================================
# DELETE PLAYLIST
# =============================================================

@router.post("/{id_playlist}/portada")
def subir_portada_playlist(
    id_playlist: int,
    archivo: UploadFile = File(...),
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user),
):
    playlist = db.query(Playlist).filter(
        Playlist.id_playlist == id_playlist,
        Playlist.fk_id_usuario == usuario_actual.id_usuario,
    ).first()
    if playlist is None:
        raise HTTPException(status_code=404, detail="Álbum no encontrado")

    try:
        formato = validar_imagen(archivo)
        contenido = archivo.file.read(settings.MAX_COVER_SIZE_MB * 1024 * 1024 + 1)
        if not contenido:
            raise ValueError("La imagen está vacía")
        if len(contenido) > settings.MAX_COVER_SIZE_MB * 1024 * 1024:
            raise ValueError("La imagen supera el tamaño máximo permitido")
        tipos = {"jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp"}
        playlist.portada_datos = contenido
        playlist.portada_tipo = tipos.get(formato)
        if not playlist.portada_tipo:
            raise ValueError("El formato de imagen no está permitido")
        db.commit()
    except ValueError as error:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        db.rollback()
        raise HTTPException(status_code=500, detail="No se pudo guardar la portada") from error

    return {"mensaje": "Portada guardada"}


@router.get("/{id_playlist}/portada")
def obtener_portada_playlist(
    id_playlist: int,
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user),
):
    playlist = db.query(Playlist).filter(
        Playlist.id_playlist == id_playlist,
        Playlist.fk_id_usuario == usuario_actual.id_usuario,
    ).first()
    if playlist is None or not playlist.portada_datos:
        raise HTTPException(status_code=404, detail="Portada no encontrada")
    return Response(content=playlist.portada_datos, media_type=playlist.portada_tipo or "application/octet-stream")


@router.delete("/{id_playlist}/portada")
def eliminar_portada_playlist(
    id_playlist: int,
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user),
):
    playlist = db.query(Playlist).filter(
        Playlist.id_playlist == id_playlist,
        Playlist.fk_id_usuario == usuario_actual.id_usuario,
    ).first()
    if playlist is None:
        raise HTTPException(status_code=404, detail="Álbum no encontrado")
    playlist.portada_datos = None
    playlist.portada_tipo = None
    db.commit()
    return {"mensaje": "Portada eliminada"}


@router.delete("/{id_playlist}")
def eliminar_playlist(
    id_playlist: int,
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return eliminar_playlist_controller(
        db,
        id_playlist,
        usuario_actual.id_usuario
    )
