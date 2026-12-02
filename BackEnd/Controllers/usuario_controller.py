from sqlalchemy.orm import Session
from fastapi import HTTPException, status, UploadFile
import logging

from Schemas.usuario import UsuarioCreate, UsuarioUpdate

from Services.usuario_service import (
    registrar_usuario,
    obtener_usuario_por_id,
    obtener_usuario_por_correo,
    actualizar_usuario,
    actualizar_foto_perfil,
    eliminar_foto_perfil,
    eliminar_usuario
)

from Utils.file_manager import eliminar_archivo
from Utils.image_storage import leer_imagen_cargada


logger = logging.getLogger(__name__)


# =============================================================
# REGISTER USER
# =============================================================

def registrar_usuario_controller(
    db: Session,
    datos: UsuarioCreate
):

    try:
        usuario = registrar_usuario(db, datos)
        return usuario

    except ValueError as error:
        logger.exception("Error ValueError durante el registro")

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )

    except Exception as error:
        logger.exception("Error inesperado durante el registro")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al registrar el usuario"
        )


# =============================================================
# GET USER BY ID
# =============================================================

def obtener_usuario_controller(
    db: Session,
    id_usuario: int,
    id_usuario_autenticado: int
):

    if id_usuario != id_usuario_autenticado:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No autorizado para consultar este usuario"
        )

    usuario = obtener_usuario_por_id(
        db,
        id_usuario
    )

    if usuario is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado"
        )

    return usuario


# =============================================================
# GET USER BY EMAIL
# =============================================================

def obtener_usuario_por_correo_controller(
    db: Session,
    correo: str
):

    usuario = obtener_usuario_por_correo(
        db,
        correo
    )

    if usuario is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado"
        )

    return usuario


# =============================================================
# UPDATE USER PROFILE
# =============================================================

def actualizar_usuario_controller(
    db: Session,
    id_usuario: int,
    datos: UsuarioUpdate,
    id_usuario_autenticado: int
):

    if id_usuario != id_usuario_autenticado:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No autorizado para actualizar este usuario"
        )

    usuario = obtener_usuario_por_id(
        db,
        id_usuario
    )

    if usuario is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado"
        )

    try:
        return actualizar_usuario(
            db,
            usuario,
            datos
        )

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )

    except Exception:
        logger.exception("Error al actualizar el usuario")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al actualizar el usuario"
        )


# =============================================================
# UPLOAD / REPLACE PROFILE PHOTO
# =============================================================

def actualizar_foto_perfil_controller(
    db: Session,
    id_usuario: int,
    archivo: UploadFile,
    id_usuario_autenticado: int
):
    if id_usuario != id_usuario_autenticado:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No autorizado para actualizar esta fotografía"
        )

    usuario = obtener_usuario_por_id(db, id_usuario)
    if usuario is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuario no encontrado")

    try:
        datos_imagen, tipo_imagen = leer_imagen_cargada(archivo)
        ruta_anterior = actualizar_foto_perfil(db, usuario, datos_imagen, tipo_imagen)
        if ruta_anterior:
            try:
                eliminar_archivo(ruta_anterior)
            except Exception:
                logger.warning("No fue posible eliminar la fotografía anterior del usuario %s", id_usuario)

        return {
            "mensaje": "Fotografía de perfil actualizada correctamente",
            "ruta_foto_perfil": usuario.ruta_foto_perfil,
            "foto_perfil_tipo": usuario.foto_perfil_tipo
        }
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error))
    except HTTPException:
        raise
    except Exception:
        logger.exception("Error al actualizar la fotografía de perfil")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al actualizar la fotografía de perfil"
        )


# =============================================================
# REMOVE PROFILE PHOTO
# =============================================================

def eliminar_foto_perfil_controller(
    db: Session,
    id_usuario: int,
    id_usuario_autenticado: int
):

    if id_usuario != id_usuario_autenticado:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No autorizado para eliminar esta fotografía"
        )

    usuario = obtener_usuario_por_id(
        db,
        id_usuario
    )

    if usuario is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado"
        )

    try:

        ruta_anterior = eliminar_foto_perfil(
            db,
            usuario
        )

        if ruta_anterior:

            try:

                eliminar_archivo(
                    ruta_anterior
                )

            except Exception:

                logger.warning(
                    "No fue posible eliminar físicamente "
                    "la fotografía del usuario %s",
                    id_usuario
                )

        return {
            "mensaje": "Fotografía de perfil eliminada correctamente"
        }

    except Exception:

        logger.exception(
            "Error al eliminar la fotografía de perfil"
        )

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al eliminar la fotografía de perfil"
        )


# =============================================================
# DELETE USER
# =============================================================

def eliminar_usuario_controller(
    db: Session,
    id_usuario: int,
    id_usuario_autenticado: int
):

    if id_usuario != id_usuario_autenticado:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No autorizado para eliminar este usuario"
        )

    usuario = obtener_usuario_por_id(
        db,
        id_usuario
    )

    if usuario is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado"
        )

    ruta_foto = usuario.ruta_foto_perfil

    try:

        eliminar_usuario(
            db,
            usuario
        )

        if ruta_foto:

            try:

                eliminar_archivo(
                    ruta_foto
                )

            except Exception:

                logger.warning(
                    "No fue posible eliminar físicamente "
                    "la fotografía del usuario eliminado %s",
                    id_usuario
                )

        return {
            "mensaje": "Cuenta eliminada correctamente"
        }

    except Exception:

        logger.exception(
            "Error al eliminar la cuenta del usuario %s",
            id_usuario
        )

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al eliminar la cuenta"
        )