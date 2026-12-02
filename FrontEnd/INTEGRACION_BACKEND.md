AETHEL MUSIC - CONSOLIDACION FRONTEND

Base seleccionada: FrontEnd.zip (version con service API y hook useLibrary). FrontEnd (2).zip incluye una copia anidada y cambios que eliminan o debilitan el consumo API/audio; se conservaron los flujos conectados de la primera version.

Integracion revisada contra BackEnd.zip:
- API base: VITE_API_URL o http://127.0.0.1:8000
- Login: POST /api/auth/login (correo, password), token bearer.
- Registro: POST /api/usuarios/registro (nombre, correo, password).
- Biblioteca: GET /api/pistas/ y GET /api/pistas/{id}/audio.
- Playlists: /api/playlists/ y /api/playlists/{id}/pistas.
- Favoritos: /api/favoritos/.
- Importacion: POST /api/pistas/importar con campo archivo.

Se mantuvieron api.js, useLibrary y componentes.

Pendiente: validar localmente CORS/DB y probar login, importacion/reproduccion, favoritos y playlists. Consolidacion de archivos, no certifica pruebas end-to-end.
