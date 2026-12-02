import mimetypes
from pathlib import Path

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from db.database import get_db
from Core.dependencies import get_current_user
from Core.config import settings

from Controllers.efecto_controller import (
    registrar_efecto_controller,
    obtener_efectos_usuario_controller,
    obtener_efecto_controller,
    eliminar_efecto_controller
)


router = APIRouter(
    prefix="/api/efectos",
    tags=["Efectos"]
)


# =============================================================
# REGISTER EFFECT
# =============================================================

@router.post("/importar")
def importar_efecto(
    archivo: UploadFile = File(...),
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return registrar_efecto_controller(
        db,
        archivo,
        usuario_actual.id_usuario
    )


# =============================================================
# GET USER EFFECTS
# =============================================================

@router.get("/")
def listar_efectos(
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return obtener_efectos_usuario_controller(
        db,
        usuario_actual.id_usuario
    )


# =============================================================
# PLAY EFFECT AUDIO
# =============================================================

@router.get("/{id_efecto}/audio")
def reproducir_efecto(
    id_efecto: int,
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):
    efecto = obtener_efecto_controller(db, id_efecto, usuario_actual.id_usuario)
    ruta = Path(efecto.ruta_archivo).resolve()
    try:
        ruta.relative_to(Path(settings.EFFECTS_DIR).resolve())
    except ValueError:
        raise HTTPException(status_code=404, detail="El archivo de efecto no está disponible")
    if not ruta.is_file():
        raise HTTPException(status_code=404, detail="El archivo de efecto no está disponible")
    return FileResponse(ruta, media_type=mimetypes.guess_type(ruta.name)[0] or "application/octet-stream")


# =============================================================
# GET EFFECT BY ID
# =============================================================

@router.get("/{id_efecto}")
def obtener_efecto(
    id_efecto: int,
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return obtener_efecto_controller(
        db,
        id_efecto,
        usuario_actual.id_usuario
    )


# =============================================================
# DELETE EFFECT
# =============================================================

@router.delete("/{id_efecto}")
def eliminar_efecto(
    id_efecto: int,
    db: Session = Depends(get_db),
    usuario_actual = Depends(get_current_user)
):

    return eliminar_efecto_controller(
        db,
        id_efecto,
        usuario_actual.id_usuario
    )

