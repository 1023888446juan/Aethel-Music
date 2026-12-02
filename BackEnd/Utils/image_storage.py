from Core.config import settings
from Utils.audio_validator import validar_imagen


MIME_BY_FORMAT = {
    "jpeg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",
}


def leer_imagen_cargada(archivo):
    formato = validar_imagen(archivo)
    archivo.file.seek(0)
    contenido = archivo.file.read(settings.MAX_COVER_SIZE_MB * 1024 * 1024 + 1)
    if not contenido:
        raise ValueError("La imagen está vacía")
    if len(contenido) > settings.MAX_COVER_SIZE_MB * 1024 * 1024:
        raise ValueError("La imagen supera el tamaño máximo permitido")
    return contenido, MIME_BY_FORMAT[formato]


def tipo_mime_por_extension(extension: str) -> str | None:
    extension = extension.lower().lstrip(".")
    if extension in {"jpg", "jpeg"}:
        return "image/jpeg"
    if extension == "png":
        return "image/png"
    if extension == "webp":
        return "image/webp"
    return None
