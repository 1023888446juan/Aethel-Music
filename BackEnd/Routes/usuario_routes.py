import mimetypes
from pathlib import Path

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session

from db.database import get_db
from Core.config import settings
from Core.dependencies import get_current_user

from Schemas.usuario import UsuarioCreate, UsuarioUpdate, UsuarioResponse

from Controllers.usuario_controller import (
    registrar_usuario_controller,
    obtener_usuario_controller,
    actualizar_usuario_controller,
    eliminar_usuario_controller,
    actualizar_foto_perfil_controller,
    eliminar_foto_perfil_controller
)


router = APIRouter(
    prefix="/api/usuarios",
    tags=["Usuarios"]
)


# =============================================================
# REGISTER USER
# =============================================================

@router.post(
    "/registro",
    response_model=UsuarioResponse
)
def registrar_usuario(
    datos: UsuarioCreate,
    db: Session = Depends(get_db)
):

    return registrar_usuario_controller(
        db,
        datos
    )


# =============================================================
# GET AUTHENTICATED USER
# =============================================================

@router.get(
    "/perfil",
    response_model=UsuarioResponse
)
def obtener_perfil(
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return obtener_usuario_controller(
        db,
        usuario_actual.id_usuario,
        usuario_actual.id_usuario
    )


# =============================================================
# UPDATE AUTHENTICATED USER
# =============================================================

@router.put(
    "/perfil",
    response_model=UsuarioResponse
)
def actualizar_perfil(
    datos: UsuarioUpdate,
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return actualizar_usuario_controller(
        db,
        usuario_actual.id_usuario,
        datos,
        usuario_actual.id_usuario
    )


# =============================================================
# UPLOAD / REPLACE PROFILE PHOTO
# =============================================================

# =============================================================
# GET AUTHENTICATED PROFILE PHOTO
# =============================================================

@router.get("/perfil/foto")
def obtener_foto_perfil(
    db: Session = Depends(get_db),
    usuario_actual=Depends(get_current_user)
):
    if usuario_actual.foto_perfil_datos and usuario_actual.foto_perfil_tipo:
        return Response(
            content=usuario_actual.foto_perfil_datos,
            media_type=usuario_actual.foto_perfil_tipo
        )

    ruta_guardada = usuario_actual.ruta_foto_perfil
    if not ruta_guardada:
        raise HTTPException(status_code=404, detail="El usuario no tiene foto de perfil")

    ruta = Path(ruta_guardada).resolve()
    try:
        ruta.relative_to(Path(settings.COVERS_DIR).resolve())
    except ValueError:
        raise HTTPException(status_code=404, detail="La foto de perfil no está disponible")

    if not ruta.is_file():
        raise HTTPException(status_code=404, detail="La foto de perfil no está disponible")

    media_type = mimetypes.guess_type(ruta.name)[0] or "application/octet-stream"
    contenido = ruta.read_bytes()
    if contenido and len(contenido) <= settings.MAX_COVER_SIZE_MB * 1024 * 1024:
        usuario_actual.foto_perfil_datos = contenido
        usuario_actual.foto_perfil_tipo = media_type
        try:
            db.commit()
        except Exception:
            db.rollback()
    return Response(content=contenido, media_type=media_type)

@router.post(
    "/perfil/foto"
)
def actualizar_foto_perfil(
    archivo: UploadFile = File(...),
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return actualizar_foto_perfil_controller(
        db,
        usuario_actual.id_usuario,
        archivo,
        usuario_actual.id_usuario
    )


# =============================================================
# DELETE PROFILE PHOTO
# =============================================================

@router.delete(
    "/perfil/foto"
)
def eliminar_foto_perfil(
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return eliminar_foto_perfil_controller(
        db,
        usuario_actual.id_usuario,
        usuario_actual.id_usuario
    )


# =============================================================
# DELETE AUTHENTICATED USER
# =============================================================

@router.delete(
    "/perfil"
)
def eliminar_perfil(
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return eliminar_usuario_controller(
        db,
        usuario_actual.id_usuario,
        usuario_actual.id_usuario
    )

