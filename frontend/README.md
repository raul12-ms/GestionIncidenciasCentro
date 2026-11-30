# Frontend de incidencias

Interfaz básica hecha con HTML, CSS y JavaScript sin dependencias externas. Consume la API Spring Boot disponible por defecto en `http://localhost:8080`.

## Ejecutar

1. Inicia el backend desde IntelliJ y su base de datos.
2. Abre `http://localhost:8080`; Spring Boot sirve esta interfaz junto con la API.
3. Si la API está en otra dirección, cambia el campo **API** de la barra superior.

También se puede servir la carpeta por separado con `python3 -m http.server 5500 --directory frontend`, abriendo `http://localhost:5500`.

## Funcionalidades

- Registro con rol básico e inicio/cierre de sesión.
- Almacenamiento del JWT en `localStorage` y envío como `Authorization: Bearer ...`.
- Alta, listado y consulta individual de incidencias. El backend filtra el listado según el rol y comprueba el acceso a cada incidencia.
- Cambio de estado para técnicos y administradores.
- Eliminación de incidencias y consulta/cambio de roles para administradores.
- Mensajes para errores de autenticación, permisos, validación y conectividad.

La visibilidad de las acciones en la interfaz es solo una ayuda de uso: la API debe validar cada permiso.

