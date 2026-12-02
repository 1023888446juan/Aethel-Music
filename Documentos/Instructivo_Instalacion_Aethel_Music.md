# Instructivo de instalación y ejecución de Aethel Music (Backend y Frontend)

## 1\. Objetivo

Este instructivo permite a un desarrollador preparar y ejecutar localmente el Backend y el Frontend de **Aethel Music** en Windows, utilizando PowerShell.

Se cubren la creación y activación del entorno virtual de Python, la instalación de dependencias, la configuración del archivo `.env`, la ejecución de FastAPI con Uvicorn, la instalación de Node.js y npm, la instalación de dependencias del Frontend y el inicio de Vite.

> **Alcance:** Este documento se centra en preparar y ejecutar los componentes Backend y Frontend. Se presupone que PostgreSQL y la base de datos del proyecto ya están instalados, creados y disponibles. La configuración de PostgreSQL y la creación de la base de datos no forman parte de este instructivo.

---

## 2\. Requisitos previos

- Windows con PowerShell.  
- El proyecto Aethel Music descargado o clonado.  
- PostgreSQL y la base de datos de Aethel Music disponibles.  
- Acceso a Internet para instalar paquetes.  
- Node.js y npm instalados para ejecutar el Frontend.  
- Python instalado para ejecutar el Backend.

### 2.1. Estructura esperada

En la carpeta raíz del proyecto deben encontrarse, como mínimo, las carpetas:

```
Aethel_Music/
├── BackEnd/
└── FrontEnd/
```

Los nombres y la ubicación de la carpeta raíz pueden variar en el computador donde se instale el proyecto. En los comandos siguientes se debe sustituir la ruta de ejemplo por la ruta real.

---

# PARTE I. BACKEND

## 3\. Abrir PowerShell y ubicarse en el Backend

1. Abrir PowerShell.  
2. Ingresar a la carpeta `BackEnd` del proyecto. Por ejemplo:

```powershell
cd "C:\Ruta\del\proyecto\Aethel_Music\BackEnd"
```

&nbsp;

3. Verificar que se está en la carpeta correcta:

```powershell
Get-ChildItem
```

&nbsp;

Se espera encontrar archivos como `main.py`, `requirements.txt` y `.env`, así como las carpetas del Backend.

## 4\. Crear el entorno virtual de Python

El entorno virtual permite instalar las dependencias del Backend de forma aislada, evitando interferencias con otros proyectos de Python del computador.

Ejecutar:

```powershell
python -m venv venv
```

&nbsp;

Esto crea la carpeta `venv` dentro del Backend.

### 4.1. Activar el entorno virtual

Ejecutar:

```powershell
.\venv\Scripts\Activate.ps1
```

&nbsp;

Cuando se active correctamente, PowerShell mostrará el prefijo `(venv)` al inicio de la línea de comandos.

> Si PowerShell bloquea la ejecución del script de activación por la política de ejecución, consultar la sección **10\. Solución de errores comunes**.

## 5\. Actualizar pip e instalar dependencias

Con el entorno virtual activado, actualizar pip:

```powershell
python -m pip install --upgrade pip
```

&nbsp;

Luego instalar las dependencias declaradas en `requirements.txt`:

```powershell
pip install -r requirements.txt
```

&nbsp;

La instalación puede tardar algunos minutos. Al finalizar, pip debe regresar al prompt sin indicar un error fatal.

### 5.1. Comprobar las dependencias

Opcionalmente, consultar los paquetes instalados:

```powershell
pip list
```

&nbsp;

Las dependencias exactas las determina el archivo `requirements.txt` del proyecto. No se recomienda instalar paquetes manualmente sin necesidad, salvo que el proyecto o un error de instalación lo requiera.

## 6\. Configurar el archivo `.env`

El archivo `.env` contiene variables de configuración que el Backend utiliza al ejecutarse. Debe existir en la carpeta del Backend y configurarse para el entorno donde se instalará el proyecto.

> **Seguridad:** No compartir públicamente el contenido completo del `.env`. Las claves secretas, contraseñas y credenciales deben mantenerse privadas. No subir un `.env` con secretos reales a un repositorio público.

### 6.1. Variables de configuración

El `.env` utilizado por el proyecto contiene las siguientes variables:

| Variable | Descripción | ¿Debe revisarse o modificarse? |
| :---- | :---- | :---- |
| `DATABASE_URL` | Cadena de conexión que permite al Backend conectarse a PostgreSQL. Contiene la información necesaria para identificar el servidor, puerto, base de datos y, según la configuración, las credenciales. | **Sí.** Debe ajustarse a los datos de conexión del computador de instalación. No publicar su valor. |
| `SECRET_KEY` | Clave secreta utilizada por el Backend para funciones de seguridad, como la firma de tokens, según la implementación del proyecto. | **Sí.** Debe utilizarse una clave propia, segura y privada para el entorno. No reutilizar ni publicar claves de otros entornos. |
| `JWT_ALGORITHM` | Algoritmo configurado para los procesos relacionados con la generación o validación de tokens JWT. | Revisar. Mantener el valor compatible con la implementación del proyecto, salvo que exista una razón técnica para cambiarlo. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Duración, en minutos, de la vigencia configurada para los tokens de acceso. | Revisar y ajustar si los requisitos del entorno lo ameritan. |
| `APP_NAME` | Nombre identificador de la aplicación. | Normalmente se mantiene, salvo que se quiera cambiar el nombre configurado. |
| `APP_VERSION` | Versión identificadora de la aplicación. | Revisar si se actualiza la versión del proyecto. |
| `APP_ENV` | Identifica el entorno en el que se ejecuta la aplicación, por ejemplo, desarrollo o producción, según las convenciones implementadas. | **Sí.** Ajustar según el entorno de instalación y las opciones admitidas por el código. |
| `DEBUG` | Controla el modo de depuración según la implementación del proyecto. | **Sí.** Debe configurarse apropiadamente para el entorno; no habilitarlo indiscriminadamente en producción. |
| `CORS_ORIGINS` | Lista de orígenes desde los cuales se permite que el navegador realice solicitudes al Backend. Se relaciona con las direcciones donde se ejecuta el Frontend. | **Sí.** Revisar las direcciones y los puertos del Frontend. |
| `MAX_AUDIO_SIZE_MB` | Límite configurado para el tamaño de archivos de audio, expresado en MB. | Revisar si los requisitos de carga de audio cambian. |
| `MAX_EFFECT_SIZE_MB` | Límite configurado para el tamaño de archivos de efectos, expresado en MB. | Revisar si los requisitos de carga de efectos cambian. |
| `MAX_RECORDING_SIZE_MB` | Límite configurado para el tamaño de archivos de grabación, expresado en MB. | Revisar si los requisitos de grabación cambian. |

### 6.2. Revisar la configuración de CORS

En la configuración usada durante la preparación del proyecto se contemplaron los orígenes locales:

```
http://localhost:5173
http://127.0.0.1:5173
```

Estos orígenes corresponden a las direcciones locales habituales de Vite en el puerto 5173\. Si el Frontend se ejecuta en otra dirección o puerto, se debe revisar la configuración de `CORS_ORIGINS` para que coincida con el origen real.

### 6.3. Comprobar el archivo `.env`

1. Confirmar que el archivo `.env` se encuentra dentro de `BackEnd`.  
2. Revisar que las variables requeridas por el código estén definidas.  
3. Verificar especialmente `DATABASE_URL` y `CORS_ORIGINS`.  
4. No copiar claves ni contraseñas a documentación, capturas de pantalla o repositorios públicos.

No se deben inventar valores para variables cuya configuración dependa del código o del entorno. Si existe un `.env.example`, puede utilizarse como referencia para identificar las variables requeridas, pero se deben configurar los valores reales del entorno.

## 7\. Iniciar el Backend con Uvicorn

Con PowerShell ubicado en `BackEnd` y el entorno virtual activado, ejecutar:

```powershell
python -m uvicorn main:app --reload
```

&nbsp;

### 7.1. Confirmar el inicio

Si el inicio es exitoso, Uvicorn mostrará mensajes similares a:

```
INFO:     Uvicorn running on http://127.0.0.1:8000
INFO:     Application startup complete.
```

La salida exacta puede variar.

### 7.2. Direcciones del Backend

- API local: `http://127.0.0.1:8000`  
- Documentación interactiva de FastAPI, si está habilitada: `http://127.0.0.1:8000/docs`

Mantener abierta esta terminal mientras se utiliza el Backend. El parámetro `--reload` permite que Uvicorn recargue la aplicación cuando detecta cambios en archivos de desarrollo.

---

# PARTE II. FRONTEND

## 8\. Instalar Node.js y npm en otra consola de visual studio code

El Frontend utiliza Node.js y npm para instalar dependencias y ejecutar Vite.

### 8.1. Verificar si Node.js y npm están instalados

Abrir una nueva ventana de PowerShell y ejecutar:

```powershell
node --version
npm --version
```

&nbsp;

Si ambos comandos muestran versiones, Node.js y npm están disponibles.

### 8.2. Instalar Node.js si no está disponible

Si PowerShell indica que alguno de los comandos no se reconoce:

1. Descargar el instalador de Node.js desde su sitio oficial: [https\://nodejs.org/](https://nodejs.org/)  
2. Seleccionar una versión compatible con el proyecto. Se recomienda una versión LTS, salvo que el proyecto requiera explícitamente otra.  
3. Ejecutar el instalador y seguir sus indicaciones.  
4. Asegurarse de que la opción que agrega Node.js al PATH esté habilitada, si el instalador la presenta.  
5. Cerrar y volver a abrir PowerShell.  
6. Comprobar nuevamente:

```powershell
node --version
npm --version
```

&nbsp;

## 9\. Instalar dependencias del Frontend

### 9.1. Ubicarse en la carpeta `FrontEnd`

En PowerShell ejecutar:

```powershell
cd "C:\Ruta\del\proyecto\Aethel_Music\FrontEnd"
```

&nbsp;

Sustituir la ruta por la ubicación real del proyecto.

Verificar el contenido:

```powershell
Get-ChildItem
```

&nbsp;

Se espera encontrar `package.json` y, si está incluido en el proyecto, `package-lock.json`.

### 9.2. Instalar dependencias

Ejecutar:

```powershell
npm install
```

&nbsp;

Este comando lee la configuración de `package.json`, descarga las dependencias necesarias y crea o actualiza la carpeta `node_modules`. Cuando existe un `package-lock.json`, npm lo utiliza para resolver las versiones de acuerdo con el archivo de bloqueo.

Esperar hasta que el comando finalice.

## 10\. Iniciar el Frontend con Vite

Desde la carpeta `FrontEnd`, ejecutar:

```powershell
npm run dev
```

&nbsp;

### 10.1. Confirmar el inicio

Vite debe mostrar una salida similar a:

```
VITE vX.X.X ready in XXX ms

➜ Local:   http://localhost:5173/
➜ Network: use --host to expose
```

### 10.2. Abrir Aethel Music

1. Abrir el navegador.

2. Ingresar a:

   `http://localhost:5173/`

3. Confirmar que la interfaz de Aethel Music se carga.

Mantener abierta la terminal donde se ejecuta Vite mientras se utiliza el Frontend.

---

# PARTE III. EJECUCIÓN SIMULTÁNEA

## 11\. Ejecutar Backend y Frontend

Para utilizar Aethel Music localmente, deben ejecutarse ambos servidores al mismo tiempo.

### Terminal 1: Backend

1. Abrir PowerShell.  
2. Ubicarse en la carpeta `BackEnd`.  
3. Activar el entorno virtual.  
4. Ejecutar Uvicorn:

```powershell
cd "C:\Ruta\del\proyecto\Aethel_Music\BackEnd"
.\venv\Scripts\Activate.ps1
python -m uvicorn main:app --reload
```

&nbsp;

### Terminal 2: Frontend

1. Abrir una segunda ventana de PowerShell.  
2. Ubicarse en la carpeta `FrontEnd`.  
3. Ejecutar Vite:

```powershell
cd "C:\Ruta\del\proyecto\Aethel_Music\FrontEnd"
npm run dev
```

&nbsp;

### 11.1. Direcciones locales de referencia

| Componente | Dirección |
| :---- | :---- |
| Frontend (Vite) | `http://localhost:5173/` |
| Backend (FastAPI) | `http://127.0.0.1:8000` |
| Documentación API (si está habilitada) | `http://127.0.0.1:8000/docs` |

---

# PARTE IV. SOLUCIÓN DE ERRORES COMUNES

## 12\. Error de conexión en FastAPI

### Síntoma

El Backend no inicia o aparecen errores de conexión relacionados con PostgreSQL, por ejemplo, que no se puede conectar al servidor o que la base de datos no existe.

### Verificaciones

1. Confirmar que PostgreSQL está iniciado.  
2. Revisar los datos de conexión en `DATABASE_URL`.  
3. Confirmar que el nombre de la base de datos es correcto.  
4. Verificar que el servidor, puerto, usuario y demás datos de conexión corresponden al entorno.  
5. Comprobar que el `.env` se encuentra en la ubicación esperada por el Backend.  
6. Revisar el mensaje de error completo en PowerShell.

> No se debe compartir la cadena de conexión completa ni contraseñas al solicitar ayuda.

## 13\. Error al ejecutar `npm install`

### Síntoma

npm muestra errores al descargar o resolver dependencias.

### Verificaciones

1. Confirmar que PowerShell está ubicado en `FrontEnd`.  
2. Comprobar que `package.json` existe:

```powershell
Get-ChildItem package.json
```

&nbsp;

3. Comprobar la conectividad a Internet.  
4. Verificar las versiones instaladas:

```powershell
node --version
npm --version
```

&nbsp;

5. Leer el mensaje de error completo y determinar si se trata de un problema de red, compatibilidad, permisos o dependencias.

No eliminar `package-lock.json` ni ejecutar comandos de limpieza de forma indiscriminada. Antes de modificar archivos de bloqueo o dependencias, identificar el origen del error.

## 14\. Vite no inicia

### Síntoma

El comando `npm run dev` falla, no encuentra el script o no puede iniciar el servidor.

### Verificaciones

1. Confirmar que se está en la carpeta `FrontEnd`.  
2. Comprobar que `package.json` existe.  
3. Verificar que se instalaron las dependencias con `npm install`.  
4. Comprobar que Node.js y npm funcionan.  
5. Leer el mensaje de error de Vite.

Si el error indica que el puerto 5173 está ocupado, revisar si existe otra instancia de Vite ejecutándose. No cerrar procesos desconocidos sin identificarlos.

## 15\. El Frontend no se conecta al Backend

### Síntoma

La interfaz se abre, pero las solicitudes al Backend fallan, no cargan datos o aparecen errores en el navegador.

### Verificaciones

1. Confirmar que Uvicorn está ejecutándose.

2. Abrir la documentación de la API, si está habilitada:

   `http://127.0.0.1:8000/docs`

3. Confirmar que Vite se está ejecutando en la dirección esperada.

4. Revisar `CORS_ORIGINS` en el `.env` del Backend.

5. Confirmar que las direcciones de CORS corresponden al origen real del Frontend, incluyendo el protocolo, host y puerto.

6. Revisar la configuración del Frontend que define la URL de la API. Esta configuración puede variar según los archivos y la implementación del proyecto.

7. Abrir las herramientas de desarrollo del navegador (F12) y revisar la pestaña **Console** y **Network**.

8. Identificar si el problema es de CORS, URL incorrecta, Backend detenido, ruta inexistente o respuesta de error de la API.

> No cambiar URLs ni variables sin identificar primero qué dirección utiliza realmente el Frontend y cuál está escuchando el Backend.

---

# 16\. Lista de comprobación final

Antes de utilizar Aethel Music, confirmar:

- [ ] El proyecto está descargado y sus carpetas `BackEnd` y `FrontEnd` están disponibles.  
- [ ] Python está instalado.  
- [ ] El entorno virtual `venv` se creó y activó.  
- [ ] Las dependencias del Backend se instalaron desde `requirements.txt`.  
- [ ] El archivo `.env` está configurado para el entorno local.  
- [ ] PostgreSQL y la base de datos están disponibles.  
- [ ] Uvicorn inició correctamente.  
- [ ] Node.js está instalado.  
- [ ] npm está disponible.  
- [ ] Las dependencias del Frontend se instalaron con `npm install`.  
- [ ] Vite inició correctamente.  
- [ ] La interfaz se abre en `http://localhost:5173/`.  
- [ ] El Frontend puede comunicarse con el Backend.

---

## 17\. Comandos de referencia rápida

### Backend

```powershell
cd "C:\Ruta\del\proyecto\Aethel_Music\BackEnd"
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
python -m uvicorn main:app --reload
```

&nbsp;

### Frontend

```powershell
cd "C:\Ruta\del\proyecto\Aethel_Music\FrontEnd"
node --version
npm --version
npm install
npm run dev
```

&nbsp;

### Direcciones

```
Frontend:     http://localhost:5173/
Backend:      http://127.0.0.1:8000
API Docs:     http://127.0.0.1:8000/docs
```

**Nota:** Los comandos de referencia rápida son para la preparación inicial. En ejecuciones posteriores, normalmente basta con activar el entorno virtual del Backend y ejecutar Uvicorn, y abrir la carpeta FrontEnd y ejecutar Vite. Las dependencias no necesitan reinstalarse en cada inicio, salvo que hayan cambiado o que el entorno se haya recreado.