# Gestión de incidencias del centro

API REST con Spring Boot y autenticación JWT para registrar y gestionar las incidencias de un
centro educativo (una avería en un aula, un equipo que no funciona, etc.), con un frontend
sencillo en HTML, CSS y JavaScript.

## Resumen y funcionalidades

Cada incidencia tiene título, descripción, fecha de creación (automática), estado
(`ABIERTA`, `EN_PROCESO` o `RESUELTA`) y autor.

| Acción | USER | TECNICO | ADMIN |
|---|:---:|:---:|:---:|
| Registrarse e iniciar sesión | Sí | Sí | Sí |
| Crear una incidencia | Sí | Sí | Sí |
| Consultar sus propias incidencias | Sí | Sí | Sí |
| Consultar cualquier incidencia | No | Sí | Sí |
| Cambiar el estado de una incidencia | No | Sí | Sí |
| Eliminar cualquier incidencia | No | No | Sí |
| Consultar usuarios y modificar sus roles | No | No | Sí |

Puntos clave:

- **Registro público** siempre con `ROLE_USER`. Aunque el JSON incluya un rol, se ignora.
  Las contraseñas se guardan cifradas con **BCrypt**.
- **Login** que devuelve un **JWT** firmado con una clave configurada en `application.properties`.
  El token incluye el email del usuario (`sub`), sus `roles`, la caducidad (`exp`), quién lo
  emite (`iss`), cuándo se creó (`iat`) y el `nombre` como claim adicional no sensible.
- **El autor de una incidencia se obtiene del token**, nunca de un id enviado por el cliente.
  El estado inicial siempre es `ABIERTA`.
- **Reto principal:** un `USER` solo ve sus incidencias, tanto en el listado como en
  `GET /incidencias/{id}`. Si cambia el número de la URL por el de una incidencia ajena,
  recibe `404`. La comprobación se hace en el backend con la identidad autenticada.
- **Administración de roles** solo para `ADMIN`, validando en el backend que el rol sea
  `USER`, `TECNICO` o `ADMIN`.
- **Frontend** que adapta lo que se ve según el rol. Las restricciones reales están en el
  backend.

## Tecnologías

- Java 21, Maven (Maven Wrapper incluido) y Spring Boot 4.2.
- Spring Web MVC, Spring Data JPA (Hibernate) y Bean Validation.
- Spring Security con OAuth2 Resource Server (validación del JWT) y JJWT 0.13.0 (generación del JWT).
- MySQL (en mi caso en un contenedor de Docker) y Lombok.
- Frontend: HTML, CSS y JavaScript sin frameworks ni librerías.

## Requisitos

- JDK 21. Con versiones muy nuevas del JDK, Lombok puede fallar al compilar.
- MySQL en `localhost:3306`. Por ejemplo, con Docker:
  ```bash
  docker run -d --name mysql -e MYSQL_ROOT_PASSWORD=1234 -p 3306:3306 mysql
  ```
- IntelliJ IDEA (opcional) y Postman para probar la API.

## Instalación y configuración

1. Clona el repositorio y ábrelo en IntelliJ como proyecto Maven.
2. Revisa `src/main/resources/application.properties`:

   ```properties
   spring.datasource.url=jdbc:mysql://localhost:3306/incidencias-centro?createDatabaseIfNotExist=true
   spring.datasource.username=root
   spring.datasource.password=1234
   spring.jpa.hibernate.ddl-auto=update

   jwt.secret=${JWT_SECRET:...clave de desarrollo...}
   jwt.expiration-hours=${JWT_EXPIRATION_HOURS:24}
   ```

   - La base de datos `incidencias-centro` se crea sola (`createDatabaseIfNotExist=true`) y
     Hibernate crea o actualiza las tablas al arrancar (`ddl-auto=update`).
   - La clave JWT se puede pasar con la variable de entorno `JWT_SECRET` (mínimo 32 caracteres).
     Si no se define, se usa la clave de desarrollo del archivo. Al ser una clave **fija**, los
     tokens siguen siendo válidos aunque se reinicie la aplicación.

## Ejecución

### Backend

Ejecuta `GestionIncidenciasCentroApplication` desde IntelliJ, o desde la raíz del proyecto:

```bash
./mvnw spring-boot:run        # Linux / macOS / Git Bash
mvnw.cmd spring-boot:run      # Windows
```

La API queda disponible en `http://localhost:8080`.

### Frontend

El frontend está en la carpeta `/frontend`. En el `pom.xml` se ha configurado que Maven copie
`index.html`, `app.js` y `styles.css` a los recursos estáticos, así que **Spring Boot lo sirve
junto con la API**. No hace falta arrancar nada más: basta con abrir `http://localhost:8080`.

También se puede servir por separado en el puerto 5500 (por ejemplo con Live Server). Para ese
caso está la clase `CorsConfig`, que permite peticiones desde `http://localhost:5500`.

### Preparar los usuarios de prueba

1. Registra varios usuarios con `POST /auth/register` (o desde el frontend). Todos empiezan con `ROLE_USER`.
2. Asigna el primer administrador directamente en la base de datos de desarrollo:
   ```sql
   UPDATE usuario SET roles = 'ROLE_ADMIN' WHERE email = 'admin@test.com';
   ```
3. Inicia sesión con ese administrador y asigna el rol `TECNICO` a otro usuario con
   `PATCH /usuarios/{id}/roles` (o desde el panel **Usuarios y roles** del frontend).
4. El usuario al que se le cambia el rol tiene que **volver a iniciar sesión** para obtener un
   token con el rol nuevo (ver la sección de decisiones técnicas).

## Endpoints

En Postman, las rutas protegidas necesitan **Authorization → Bearer Token** con el token
obtenido en el login. Los cuerpos se envían en **Body → raw → JSON**.

| Método | Ruta | Permisos | Descripción |
|---|---|---|---|
| POST | `/auth/register` | Público | Registra un usuario con `ROLE_USER` |
| POST | `/auth/login` | Público | Devuelve el JWT |
| GET | `/incidencias` | USER, TECNICO, ADMIN | USER: solo las suyas. TECNICO/ADMIN: todas |
| GET | `/incidencias/{id}` | USER, TECNICO, ADMIN | USER: solo si es suya (si no, 404) |
| POST | `/incidencias` | USER, TECNICO, ADMIN | Crea una incidencia; el autor sale del token |
| PATCH | `/incidencias/{id}/estado` | TECNICO, ADMIN | Cambia el estado |
| DELETE | `/incidencias/{id}` | ADMIN | Elimina una incidencia |
| GET | `/usuarios` | ADMIN | Lista los usuarios |
| GET | `/usuarios/buscar?nombre=texto` | ADMIN | Busca usuarios cuyo nombre contenga el texto |
| PATCH | `/usuarios/{id}/roles` | ADMIN | Cambia el rol de un usuario |

### Ejemplos de body JSON

**POST `/auth/register`** (los apellidos y la fecha de nacimiento son opcionales):
```json
{
  "nombre": "Ana",
  "apellidos": "López García",
  "email": "ana@test.com",
  "password": "1234",
  "fechaNacimiento": "2005-04-12"
}
```
Respuestas: `201` con el usuario creado (sin contraseña), `400` si faltan datos o son inválidos
y `409` si el email ya está registrado.

**POST `/auth/login`**:
```json
{
  "email": "ana@test.com",
  "password": "1234"
}
```
Respuesta `200`:
```json
{ "token": "eyJhbGciOiJIUzI1NiJ9..." }
```
Con credenciales incorrectas: `401`.

**POST `/incidencias`** (solo título y descripción, máximo 255 caracteres cada uno):
```json
{
  "titulo": "Proyector del aula 2",
  "descripcion": "El proyector no enciende ni con el mando ni con el botón."
}
```
Respuesta `201`:
```json
{
  "id": 1,
  "titulo": "Proyector del aula 2",
  "descripcion": "El proyector no enciende ni con el mando ni con el botón.",
  "fechaRegistro": "2026-12-01T19:44:51",
  "estado": "ABIERTA",
  "autorEmail": "ana@test.com",
  "autorNombre": "Ana"
}
```
Si se envían campos como `autor` o `estado`, se ignoran.

**PATCH `/incidencias/{id}/estado`**:
```json
{
  "estado": "EN_PROCESO"
}
```
Valores admitidos: `ABIERTA`, `EN_PROCESO` y `RESUELTA`. Respuestas: `200`, `400` si falta el
estado o no existe, `403` si es un USER y `404` si la incidencia no existe.

**PATCH `/usuarios/{id}/roles`** (el `id` es el UUID que devuelve `GET /usuarios`):
```json
{
  "rol": "TECNICO"
}
```
Valores admitidos: `USER`, `TECNICO` y `ADMIN`. Respuestas: `200`, `400` si el rol falta o no
es válido, `403` si no es ADMIN y `404` si el usuario no existe.

Los GET y el DELETE no llevan body. El DELETE devuelve `204` si se borra y `404` si no existe.

### Códigos de respuesta

| Código | Cuándo |
|---|---|
| 200 / 201 / 204 | Operación correcta / recurso creado / recurso borrado |
| 400 | Datos que faltan o no son válidos |
| 401 | Sin token, o con un token inválido o caducado |
| 403 | Token válido, pero sin el rol necesario |
| 404 | El recurso no existe (o es una incidencia ajena para un USER) |
| 409 | Email ya registrado |

## Herramientas de IA utilizadas

- **Claude** (Anthropic): Me ha ayudado a encontrar
  errores, revisar el código y probar la API, y a adaptar el frontend a los DTOs. También a
  redactar este README y el `AGENTS.md`. Le pedí que me explicara los cambios para entender
  todo el código del backend.
- **GitHub Copilot**: asistente de programación integrado en el entorno de desarrollo. Lo
  utilicé en clase para generar el frontend.

El archivo [`AGENTS.md`](AGENTS.md) contiene las instrucciones del proyecto para los agentes de
IA: tecnologías, convenciones y restricciones sobre lo visto en clase.

## Prompts principales

Prompts reales, copiados de las conversaciones (solo los relacionados con el desarrollo de la tarea).

**Con GitHub Copilot (frontend):**

> El archivo "tarea-incidencias.md" es el enunciado del ejercicio de este proyecto (excepto lo del final que es la respuesta a la pregunta que hace la tarea). QUiero que me hagas el frontend teniendo en cuenta lo siguiente: Utiliza una herramienta de inteligencia artificial para ayudarte a crear un frontend básico con HTML y JavaScript. Revisa y adapta el código generado para que funcione con tu API.
>
> El frontend debe permitir:
>
> Registrarse, iniciar sesión y cerrar sesión.
> Guardar el JWT y enviarlo en las peticiones a rutas protegidas.
> Crear y consultar incidencias, mostrando las que correspondan al usuario.
> Consultar cualquier incidencia y cambiar su estado si el usuario tiene un rol autorizado.
> Eliminar incidencias y modificar los roles de otros usuarios si el usuario es administrador.
> Mostrar los errores de autenticación, permisos y otras respuestas de la API.
> Las restricciones del frontend no sustituyen las comprobaciones del backend.
>
> Metelo en una carpeta /frontend

> y no hay otra forma de hacerlo sin eso

> ahora desde donde este, este ordenador o en otro de mi casa, el frontend deberia de funcionar no?¿¿ en http://localhost:8080

**Con Claude (backend, revisión y frontend):**

> Ya he avanzado bastante el ejercicio de incidencias. investiga porque me da Internal Server Error al hacer un post de crear una incidencia (deberia darme otros codigos)

> Para esto seria un metodo PATCH?: Cambiar el estado de una incidencia	No	Sí	Sí

> esque creo que lo estoy haciendo bien pero me devuelve 400 Bad request: (y pegué la traza del error: `HttpMessageNotReadableException: JSON parse error: Cannot deserialize value of type Incidencia$Estado from Object value`)

> lo de modificar rol en lo de usuario, que es mas adecuado pasar por el PathVariable, el id String o el email de usuario

> cual seria la mejor forma de validar el rol en el servicio en el metodo de admin de modificarrol

> Vale ya he terminado todo lo del ejercicio que seria del reto principal revisamelo a ver que te parece, he hecho todas las pruebas que pedia el ejercicio y me funciona como debe ser. Puedes hacer tu tambien las comprobaciones si quieres. Una vez me lo hayas revisado y ya este todo bien, pasaremos a hacer el frontend.

> esta ya preparado para hacer el README y el video explicativo?. (Esta el frontend hecho, lo hice en clase con ayuda de una ia "Copilot", y lo probe con varias cosas y funcionaba bien revisalo por si acaso)

> Vale reazme de nuevo entero el README.md, porque no me llega a convencer mucho (indicando lo que debía incluir según el enunciado)

## Problemas encontrados y cómo se resolvieron

### Backend

- **500 al crear una incidencia.** El id de `Incidencia` era `String` con
  `GenerationType.IDENTITY`, pero `IDENTITY` usa el `AUTO_INCREMENT` de MySQL y solo funciona
  con números. Además, el repositorio estaba declarado con `Long`. Se cambió el id a `Long` y se
  borró la tabla para que Hibernate la volviera a crear (`ddl-auto=update` no cambia el tipo
  de una columna existente).
- **400 al cambiar el estado con `{"estado": "EN_PROCESO"}`.** El controlador recibía
  `@RequestBody Incidencia.Estado`, así que Jackson intentaba convertir el JSON entero en el
  enum. Se crearon los DTOs `EstadoRequest` (`@NotNull`) y `RolRequest` (`@NotBlank`) con
  `@Valid`, para recibir un objeto JSON y validarlo.
- **El cambio de rol recibía el texto literal.** Con `@RequestBody String`, Spring no interpreta
  el JSON: `"TECNICO"` llegaba con las comillas. También se resolvió con `RolRequest`.
- **500 al registrarse.** Añadí un campo `rol` con `@NotBlank` en la entidad `Usuario`, pero el
  registro no lo rellenaba. Hibernate valida la entidad antes del INSERT y lanzaba una
  `ConstraintViolationException`, que nadie capturaba. Se quitó el campo: la validación se hace
  en el DTO y en el servicio.
- **500 con descripciones largas.** Las columnas `VARCHAR(255)` no admitían textos más largos.
  Se añadió `@Size(max = 255)` en `IncidenciaRequest`, y ahora devuelve `400`.
- **La búsqueda de usuarios sin resultados devolvía `404`.** Se cambió a `200` con una lista vacía:
  la búsqueda existe y simplemente no hay coincidencias.

### Frontend

- **El frontend en el puerto 5500 no conectaba.** La carpeta `/frontend` es estática y no se
  arranca sola. Se configuró el `pom.xml` para que Maven la copie a `static`, de modo que Spring
  Boot la sirve en el puerto 8080 junto con la API. Hubo que permitir esas rutas en
  `SecurityConfig` (`/`, `/index.html`, `/app.js`, `/styles.css`).
- **CORS.** Si se sirve el frontend por separado (puerto 5500), el navegador bloquea las
  peticiones a otro origen. Se añadió `CorsConfig` con los orígenes de desarrollo y los métodos
  usados (`GET`, `POST`, `PATCH`, `DELETE`, `OPTIONS`).
- **`localhost` desde otro ordenador.** `localhost` siempre apunta al equipo del navegador. Para
  abrirlo desde otro ordenador de la red hay que usar la IP del equipo que ejecuta Spring Boot.
  Por eso el frontend usa por defecto el mismo origen desde el que se abre.
- **El frontend dejó de cambiar estados y roles al introducir los DTOs.** Seguía enviando el
  formato antiguo: el estado como string suelto (`400`) y el rol como `text/plain` (`415`
  Unsupported Media Type). Se adaptó `app.js` para enviar `{"estado": ...}` y `{"rol": ...}` en JSON.

## Decisiones técnicas

- **`404` (y no `403`) al consultar una incidencia ajena.** Con `403`, un usuario podría
  averiguar qué ids existen probando números. Para un USER la búsqueda se hace con
  `findByIdAndAutorEmail(id, email)`, y el email sale del token, así que no se puede falsificar.
  Los `403` se reservan para operaciones que su rol no permite con ninguna incidencia, como
  borrar o cambiar el estado.
- **Filtrar en la base de datos con Query Methods** (`findByAutorEmail`,
  `findByIdAndAutorEmail`) en lugar de traer todo con `findAll()` y filtrar en Java.
- **Dos barreras de seguridad:** reglas generales en `SecurityConfig` (`requestMatchers`, que
  actúan como filtro antes del controlador) y `@PreAuthorize` en los métodos. Los `403` de mis
  rutas los produce el filtro, porque se evalúa primero.
- **DTOs de entrada y salida.** `IncidenciaRequest` no tiene ni autor ni estado, así que el
  cliente no puede imponerlos. `IncidenciaResponse` y `UsuarioResponse` no exponen la entidad,
  la contraseña ni las relaciones.
- **Validación del rol en el servicio** con una lista blanca (`USER`, `TECNICO`, `ADMIN`) y una
  excepción propia (`RolNoValidoException` → `400`). Así se valida aunque se olvide el `@Valid`.
- **El rol se guarda con el prefijo `ROLE_`**, porque `hasRole('TECNICO')` busca `ROLE_TECNICO`.
- **Sin `@ExceptionHandler(Exception.class)` genérico:** convertiría en `500` los `403` que
  lanza Spring Security.
- **Clave JWT fija** desde propiedades, para que los tokens sigan siendo válidos al reiniciar.
- **Los roles van dentro del token.** Es lo visto en clase y evita consultar la BD en cada petición.
  Como contrapartida, si un administrador cambia el rol de un usuario, su token sigue teniendo
  el rol antiguo hasta que vuelva a iniciar sesión o caduque. Las alternativas para aplicar el
  cambio al momento están explicadas en `tarea-incidencias.md` ("Para pensar").

### Limitación conocida

Jackson acepta un número como valor de un enum (su posición). Por eso `{"estado": 2}` se
interpreta como `RESUELTA`. No se ha cambiado porque requiere configurar Jackson, que no se ha
visto en clase.
