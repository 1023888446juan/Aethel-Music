# Instructivo: Configurar PostgreSQL, crear una base de datos y ejecutar un script SQL en Windows

## 1\. Objetivo

Esta guía describe el procedimiento realizado para configurar el acceso a PostgreSQL desde PowerShell en Windows, crear la base de datos `aethel_music` y ejecutar el archivo `database.sql` para construir las tablas.

Está dirigida a desarrolladores que necesiten preparar este entorno de manera manual.

## 2\. Requisitos previos

- Windows.  
- PostgreSQL instalado.  
- Acceso a una cuenta de PostgreSQL con permisos para crear bases de datos (en este procedimiento se utilizó `postgres`).  
- Un archivo SQL con la estructura de la base de datos.  
- PowerShell.

En este caso, la instalación de PostgreSQL encontrada fue la versión 18, y el ejecutable `psql.exe` se encontraba en:

```
C:\Program Files\PostgreSQL\18\bin\psql.exe
```

El archivo SQL utilizado fue:

```
C:\Users\SENA\Documents\revisar\Aethel_25-nov-2026\BackEnd\db\database.sql
```

> Las rutas anteriores corresponden al equipo en el que se realizó el procedimiento. Si se trabaja en otro equipo, se deben ajustar a las rutas reales.

## 3\. Verificar la instalación de PostgreSQL

### 3.1. Comprobar si existe la carpeta de instalación

En PowerShell, ejecutar:

```powershell
Get-ChildItem "C:\Program Files\PostgreSQL" -Directory
```

&nbsp;

Este comando lista las carpetas de versiones de PostgreSQL instaladas en la ubicación habitual.

En el equipo utilizado, se encontró la carpeta `18`.

### 3.2. Comprobar si existe `psql.exe`

Ejecutar:

```powershell
Test-Path "C:\Program Files\PostgreSQL\18\bin\psql.exe"
```

&nbsp;

Si el resultado es `True`, el ejecutable existe en esa ruta.

### 3.3. Ejecutar `psql` mediante su ruta completa

Para comprobar que el ejecutable funciona independientemente de la configuración del PATH:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" --version
```

&nbsp;

En este procedimiento, el resultado fue:

```
psql (PostgreSQL) 18.4
```

Si este comando funciona, PostgreSQL y su cliente `psql` están disponibles; si `psql` no funciona como comando corto, se puede investigar la configuración del PATH.

## 4\. Agregar PostgreSQL al PATH del sistema

### 4.1. Intento mediante la interfaz de Windows

1. Presionar `Win + R`.

2. Escribir `sysdm.cpl` y pulsar Enter.

3. Abrir la pestaña **Opciones avanzadas**.

4. Seleccionar **Variables de entorno**.

5. En **Variables del sistema**, seleccionar `Path`.

6. Pulsar **Editar**.

7. Pulsar **Nuevo** y agregar:

```
C:\Program Files\PostgreSQL\18\bin
```

8. Aceptar las ventanas para guardar.

No se deben borrar ni reemplazar las demás entradas del PATH.

### 4.2. Comprobar si la ruta se cargó en PowerShell

En una terminal PowerShell, ejecutar:

```powershell
$env:Path -split ';' | Where-Object { $_ -like '*PostgreSQL*' }
```

&nbsp;

Este comando examina el PATH que la sesión actual de PowerShell tiene disponible.

En el procedimiento realizado, la ruta no apareció en la sesión.

### 4.3. Consultar el PATH permanente del sistema

Ejecutar:

```powershell
[Environment]::GetEnvironmentVariable("Path", "Machine") -split ';' | Where-Object { $_ -like '*PostgreSQL*' }
```

&nbsp;

Este comando consulta el PATH guardado a nivel del sistema (Machine), no solamente el de la sesión actual.

Si no aparece la ruta, la modificación no quedó registrada en el PATH del sistema.

### 4.4. Agregar la ruta mediante PowerShell como administrador

1. Abrir el menú Inicio.  
2. Buscar PowerShell.  
3. Hacer clic derecho y seleccionar **Ejecutar como administrador**.

Ejecutar este bloque:

```powershell
$ruta = "C:\Program Files\PostgreSQL\18\bin"
$pathActual = [Environment]::GetEnvironmentVariable("Path", "Machine")

if (($pathActual -split ';') -notcontains $ruta) {
    [Environment]::SetEnvironmentVariable("Path", "$pathActual;$ruta", "Machine")
}

Write-Host "Ruta agregada o ya existente en el PATH del sistema."
```

&nbsp;

El bloque:

- Obtiene el PATH permanente del sistema.  
- Comprueba si la ruta de PostgreSQL ya existe.  
- Agrega la ruta únicamente si no está presente.  
- Conserva las entradas existentes.  
- Escribe un mensaje de confirmación.

### 4.5. Confirmar que el PATH permanente contiene PostgreSQL

Ejecutar nuevamente:

```powershell
[Environment]::GetEnvironmentVariable("Path", "Machine") -split ';' | Where-Object { $_ -like '*PostgreSQL*' }
```

&nbsp;

El resultado esperado incluye:

```
C:\Program Files\PostgreSQL\18\bin
```

### 4.6. Cargar el PATH en la sesión actual

En el procedimiento, aunque la ruta ya estaba guardada permanentemente, una nueva terminal no reconoció inmediatamente el comando `psql`.

Se ejecutó este comando para cargar las variables de entorno del sistema y del usuario en la sesión actual:

```powershell
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
```

&nbsp;

Después, se comprobó:

```powershell
psql --version
```

&nbsp;

El resultado fue:

```
psql (PostgreSQL) 18.4
```

> Si se ejecuta el comando de recarga en una sesión, esa sesión recibe el PATH actualizado. No sustituye la configuración permanente que se guardó previamente.

## 5\. Conectarse al servidor PostgreSQL

Ejecutar desde PowerShell:

```powershell
psql -U postgres -h localhost -p 5432 -d postgres
```

&nbsp;

Significado de los parámetros:

- `-U postgres`: conecta usando el usuario `postgres`.  
- `-h localhost`: indica que el servidor está en el equipo local.  
- `-p 5432`: utiliza el puerto 5432\.  
- `-d postgres`: se conecta inicialmente a la base de datos administrativa `postgres`.

El sistema solicita la contraseña del usuario.

> Al escribir la contraseña en la terminal, no se muestran caracteres. Es el comportamiento normal de la consola.

Si la conexión se establece, el indicador de PostgreSQL puede verse así:

```
postgres=#
```

## 6\. Crear la base de datos o reconectar si ya existe

Dentro de la consola de PostgreSQL, ejecutar:

```sql
CREATE DATABASE aethel_music;

=============
comando de reconexion
=============
\c aethel_music
```

Si se ejecuta correctamente, PostgreSQL devuelve:

```
CREATE DATABASEAhora está conectado a la base de datos «aethel_music» con el usuario «postgres».
```

Se creó la base de datos con el nombre `aethel_music`.

## 7\. Salir de la consola de PostgreSQL

Para regresar a PowerShell, ejecutar dentro de PostgreSQL:

```sql
\q
```

## 8\. Ejecutar el archivo `database.sql`

Desde PowerShell, ejecutar el siguiente comando:

```powershell
psql -U postgres -h localhost -p 5432 -d aethel_music -f Agregando la ruta de la carpeta con la base de datos
ejemplo
C:\Users\PC\Documents\Aethel_30-nov-2026\BackEnd\db\database.sql
```

&nbsp;

Significado de los parámetros:

- `-U postgres`: utiliza el usuario `postgres`.  
- `-h localhost`: se conecta al servidor local.  
- `-p 5432`: utiliza el puerto 5432\.  
- `-d aethel_music`: ejecuta el script sobre la base de datos recién creada.  
- `-f "ruta"`: indica el archivo SQL que se ejecutará.

Durante la ejecución pueden aparecer mensajes como `CREATE TABLE`, `CREATE SEQUENCE` u otros, dependiendo del contenido del script.

## 9\. Verificar la creación de las tablas

### 9.1. Conectarse a la base de datos

Desde PowerShell:

```powershell
psql -U postgres -h localhost -p 5432 -d aethel_music
```

&nbsp;

### 9.2. Listar las tablas

Dentro de la consola de PostgreSQL, ejecutar:

```sql
\dt
```

En el procedimiento descrito, se verificaron las siguientes nueve tablas:

## Tabla

`configuracion` `efecto` `favorito` `grabacion` `pad` `pista` `playlist` `playlist_pista` `usuario`

La consola mostró nueve tablas dentro del esquema `public`.

## 10\. Resultado final

El procedimiento finalizó correctamente con los siguientes resultados:

- PostgreSQL 18.4 fue reconocido desde PowerShell.  
- La ruta `C:\Program Files\PostgreSQL\18\bin` quedó registrada en el PATH permanente del sistema.  
- Se estableció conexión con PostgreSQL usando el usuario `postgres`.  
- Se creó la base de datos `aethel_music`.  
- Se ejecutó el script `database.sql`.  
- Se verificó la existencia de nueve tablas en el esquema `public`.

## 11\. Resumen de comandos

### PowerShell

```powershell
# Listar las carpetas de versiones de PostgreSQL
Get-ChildItem "C:\Program Files\PostgreSQL" -Directory

# Comprobar si existe psql.exe
Test-Path "C:\Program Files\PostgreSQL\18\bin\psql.exe"

# Ejecutar psql por ruta completa
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" --version

# Revisar el PATH de la sesión
$env:Path -split ';' | Where-Object { $_ -like '*PostgreSQL*' }

# Consultar el PATH permanente del sistema
[Environment]::GetEnvironmentVariable("Path", "Machine") -split ';' | Where-Object { $_ -like '*PostgreSQL*' }

# Agregar PostgreSQL al PATH del sistema (PowerShell como administrador)
$ruta = "C:\Program Files\PostgreSQL\18\bin"
$pathActual = [Environment]::GetEnvironmentVariable("Path", "Machine")

if (($pathActual -split ';') -notcontains $ruta) {
    [Environment]::SetEnvironmentVariable("Path", "$pathActual;$ruta", "Machine")
}

Write-Host "Ruta agregada o ya existente en el PATH del sistema."

# Cargar el PATH en la sesión actual
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")

# Verificar la versión
psql --version

# Conectarse a PostgreSQL
psql -U postgres -h localhost -p 5432 -d postgres

# Ejecutar el script sobre la base de datos
psql -U postgres -h localhost -p 5432 -d aethel_music -f "C:\Users\SENA\Documents\revisar\Aethel_25-nov-2026\BackEnd\db\database.sql"
```

&nbsp;

### SQL y comandos de la consola PostgreSQL

```sql
-- Crear la base de datos
CREATE DATABASE aethel_music;
```

&nbsp;

```
-- Salir de PostgreSQL
\q

-- Listar las tablas de la base de datos
\dt
```

## 12\. Recomendaciones

- Verificar la versión de PostgreSQL instalada antes de copiar rutas de otros equipos.  
- Confirmar que el archivo `database.sql` existe y que su ruta es correcta.  
- Ejecutar el script sobre la base de datos prevista, verificando el parámetro `-d`.  
- No eliminar las entradas existentes del PATH al agregar PostgreSQL.  
- Utilizar una cuenta con los permisos necesarios para crear bases de datos y tablas.  
- Guardar este procedimiento para reutilizarlo en equipos donde se configure el entorno de desarrollo.