
import logging

from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from Core.config import settings

from Services.pista_service import (
    registrar_pista,
    obtener_pistas_usuario,
    obtener_pista_por_id,
    obtener_pista_por_uuid,
    eliminar_pista,
    calcular_hash_archivo,
    buscar_pista_duplicada,
    extraer_metadatos_audio
)

from Schemas.pista import PistaCreate

from Utils.file_manager import (
    guardar_pista,
    eliminar_archivo
)

from Utils.image_storage import tipo_mime_por_extension


# ============================================================
# LOGGING
# ============================================================

logger = logging.getLogger(__name__)


# ============================================================
# CONSULTAR BIBLIOTECA DEL USUARIO
# ============================================================

def obtener_pistas_usuario_controller(
    db: Session,
    id_usuario: int
):

    try:

        return obtener_pistas_usuario(
            db,
            id_usuario
        )

    except Exception:

        logger.exception(
            "Error al consultar biblioteca del usuario %s",
            id_usuario
        )

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al consultar la biblioteca musical"
        )


# ============================================================
# CONSULTAR PISTA POR ID
# ============================================================

def obtener_pista_controller(
    db: Session,
    id_pista: int,
    id_usuario: int
):

    pista = obtener_pista_por_id(
        db,
        id_pista,
        id_usuario
    )

    if not pista:

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pista no encontrada"
        )

    return pista


# ============================================================
# CONSULTAR PISTA POR UUID
# ============================================================

def obtener_pista_por_uuid_controller(
    db: Session,
    uuid_pista: str,
    id_usuario: int
):

    pista = obtener_pista_por_uuid(
        db,
        uuid_pista,
        id_usuario
    )

    if not pista:

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pista no encontrada"
        )

    return pista


# ============================================================
# IMPORTAR PISTA
# ============================================================

def importar_pista_controller(
    db: Session,
    archivo,
    id_usuario: int
):

    ruta_archivo = None

    portada_datos = None
    portada_tipo = None

    nombre_archivo = (
        archivo.filename or "archivo_audio"
    )

    try:

        # ----------------------------------------------------
        # 1. GUARDAR ARCHIVO FISICAMENTE
        # ----------------------------------------------------
        # guardar_pista valida:
        # - Existencia del archivo.
        # - Extensión permitida.
        # - Tamaño máximo.
        # - Archivo no vacío.
        # - Directorio de almacenamiento autorizado.

        ruta_archivo = guardar_pista(
            archivo
        )

        # ----------------------------------------------------
        # 2. CALCULAR HASH SHA-256
        # ----------------------------------------------------

        hash_archivo = calcular_hash_archivo(
            ruta_archivo
        )

        # ----------------------------------------------------
        # 3. VERIFICAR DUPLICADOS
        # ----------------------------------------------------

        pista_duplicada = buscar_pista_duplicada(
            db,
            id_usuario,
            hash_archivo
        )

        if pista_duplicada:

            eliminar_archivo(
                ruta_archivo
            )

            ruta_archivo = None

            return {
                "estado": "duplicado",
                "mensaje": "El archivo ya existe en tu biblioteca",
                "archivo": nombre_archivo
            }

        # ----------------------------------------------------
        # 4. EXTRAER METADATOS
        # ----------------------------------------------------
        # Mutagen comprueba que el archivo pueda interpretarse
        # como un formato de audio compatible.

        metadata_audio = extraer_metadatos_audio(
            ruta_archivo,
            nombre_archivo
        )

        # ----------------------------------------------------
        # 5. OBTENER PORTADA EMBEBIDA
        # ----------------------------------------------------

        portada_embebida = metadata_audio.get(
            "portada_embebida"
        )

        if portada_embebida:

            contenido = portada_embebida["datos"]

            tipo = tipo_mime_por_extension(
                portada_embebida["extension"]
            )

            limite_portada = (
                settings.MAX_COVER_SIZE_MB * 1024 * 1024
            )

            if (
                tipo
                and contenido
                and len(contenido) <= limite_portada
            ):

                portada_datos = contenido
                portada_tipo = tipo

        # ----------------------------------------------------
        # 6. PREPARAR DATOS DE LA PISTA
        # ----------------------------------------------------

        datos_pista = PistaCreate(
            titulo=metadata_audio["titulo"],
            artista=metadata_audio["artista"],
            duracion=metadata_audio["duracion"],
            formato=metadata_audio["formato"]
        )

        # ----------------------------------------------------
        # 7. REGISTRAR EN POSTGRESQL
        # ----------------------------------------------------

        pista_registrada = registrar_pista(
            db,
            datos_pista,
            id_usuario,
            ruta_archivo,
            portada_datos,
            portada_tipo
        )

        # ----------------------------------------------------
        # 8. RESPUESTA
        # ----------------------------------------------------

        return {
            "estado": "importado",
            "mensaje": "Pista importada correctamente",
            "archivo": nombre_archivo,
            "pista": pista_registrada
        }

    # ========================================================
    # ERRORES HTTP
    # ========================================================

    except HTTPException:

        if ruta_archivo:

            try:

                eliminar_archivo(
                    ruta_archivo
                )

            except Exception:

                logger.exception(
                    "Error eliminando archivo tras excepción HTTP"
                )

        raise

    # ========================================================
    # ERRORES DE VALIDACIÓN
    # ========================================================

    except ValueError as error:

        if ruta_archivo:

            try:

                eliminar_archivo(
                    ruta_archivo
                )

            except Exception:

                logger.exception(
                    "Error eliminando archivo rechazado"
                )

        logger.warning(
            "Pista rechazada: %s | Motivo: %s",
            nombre_archivo,
            str(error)
        )

        return {
            "estado": "rechazado",
            "mensaje": str(error),
            "archivo": nombre_archivo
        }

    # ========================================================
    # ERRORES INESPERADOS
    # ========================================================

    except Exception:

        logger.exception(
            "Error inesperado al importar la pista: %s",
            nombre_archivo
        )

        if ruta_archivo:

            try:

                eliminar_archivo(
                    ruta_archivo
                )

            except Exception:

                logger.exception(
                    "No fue posible eliminar el archivo: %s",
                    ruta_archivo
                )

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al importar la pista"
        )


# ============================================================
# ELIMINAR PISTA
# ============================================================

def eliminar_pista_controller(
    db: Session,
    id_pista: int,
    id_usuario: int
):

    pista = obtener_pista_por_id(
        db,
        id_pista,
        id_usuario
    )

    if not pista:

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pista no encontrada"
        )

    ruta_archivo = pista.ruta_archivo
    ruta_portada = pista.ruta_portada

    try:

        # ELIMINAR REGISTRO DE BASE DE DATOS

        eliminar_pista(
            db,
            pista
        )

        # ELIMINAR ARCHIVO DE AUDIO

        if ruta_archivo:

            try:

                eliminar_archivo(
                    ruta_archivo
                )

            except Exception:

                logger.exception(
                    "No fue posible eliminar el audio: %s",
                    ruta_archivo
                )

        # ELIMINAR PORTADA FISICA SI EXISTE

        if ruta_portada:

            try:

                eliminar_archivo(
                    ruta_portada
                )

            except Exception:

                logger.exception(
                    "No fue posible eliminar la portada: %s",
                    ruta_portada
                )

        return {
            "mensaje": "Pista eliminada correctamente"
        }

    except Exception:

        logger.exception(
            "Error al eliminar pista %s del usuario %s",
            id_pista,
            id_usuario
        )

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al eliminar la pista"
        )
