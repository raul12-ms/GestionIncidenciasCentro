# AGENTS.md — Gestión de incidencias del centro

Instrucciones para los agentes de IA (Claude, GitHub Copilot...) que trabajen en este
proyecto. Es una práctica de 2º DAM (Programación de Aplicaciones Utilizando Frameworks).

## Proyecto

API REST para registrar y gestionar incidencias de un centro educativo, con autenticación JWT y
un frontend básico. El enunciado completo está en `tarea-incidencias.md`.

- Incidencia: título, descripción, fecha de creación (automática con `@PrePersist`), estado
  (`ABIERTA`, `EN_PROCESO`, `RESUELTA`) y autor.
- Roles: `USER`, `TECNICO` y `ADMIN` (se guardan como `ROLE_USER`, `ROLE_TECNICO` y `ROLE_ADMIN`).
- Un USER solo ve sus incidencias (listado y detalle). TECNICO y ADMIN ven todas y cambian el
  estado. Solo ADMIN elimina incidencias, consulta usuarios y cambia roles.

## Tecnologías (solo estas)

- Java 21, Maven Wrapper (`./mvnw`), Spring Boot 4.
- Spring Web MVC, Spring Data JPA (Hibernate), Bean Validation, Lombok.
- Spring Security + OAuth2 Resource Server (validar el JWT) y JJWT 0.13.0 (generarlo).
- MySQL en Docker; base de datos `incidencias-centro` con `ddl-auto=update`.
- Frontend en `/frontend`: HTML, CSS y JavaScript puro, sin frameworks ni librerías.
- Pruebas manuales con Postman.

**Restricción:** no usar tecnologías, librerías ni técnicas que no se hayan visto en clase. Si
alguna es imprescindible, explicar brevemente qué hace y por qué se usa.

## Estructura

```
com.example.gestionincidenciascentro
├── entity       Usuario (implements UserDetails), Incidencia (+ enum Estado)
├── repository   JpaRepository + Query Methods
├── service      lógica de negocio, JwtService, CustomUserDetailsService
├── controller   AuthController, IncidenciaController, UsuarioController
├── DTO          ...Request (entrada, con validaciones) y ...Response (salida)
├── config       SecurityConfig, CorsConfig
└── exception    excepciones propias + GlobalExceptionHandler
```

## Convenciones

- Entidades en singular. En entidades con relaciones usar `@Getter`/`@Setter`, nunca `@Data`
  (bucles en `toString`/`hashCode`). En DTOs `@Data` sí está bien.
- Inyección de dependencias SIEMPRE por constructor con campos `private final`
  (constructor a mano o `@RequiredArgsConstructor`). Nunca `@Autowired` en campos.
- Los controladores solo gestionan HTTP y delegan en los servicios; nunca usan repositorios.
- Los servicios devuelven DTOs. `Optional` vacío → `404` en el controlador; listas vacías → `200` con `[]`.
- Filtrar con Query Methods (`findBy...`, `existsBy...`), no con `findAll()` + `for`/`if`.
- Para actualizar: cargar la entidad existente y modificar solo los campos necesarios.
- `ResponseEntity` con códigos explícitos: `201` crear, `204` borrar, `400` datos inválidos,
  `401` sin autenticar, `403` sin permiso, `404` no existe, `409` conflicto con la BD.
- Errores con excepciones propias (`RuntimeException`) en `GlobalExceptionHandler`
  (`@RestControllerAdvice`). **No** añadir un `@ExceptionHandler(Exception.class)` genérico:
  convertiría los `403` de Spring Security en `500`.
- Validar la entrada en los DTOs con `@Valid` (no en las entidades).
- Comentarios breves en español que expliquen el porqué de lo importante.

## Reglas de seguridad (no romper)

- El autor de una incidencia se obtiene SIEMPRE de `Authentication` (`authentication.getName()`
  = email del `sub` del JWT), nunca de un id enviado por el cliente.
- El registro asigna siempre `ROLE_USER`; las contraseñas se cifran con BCrypt.
- Un USER que pide una incidencia ajena recibe `404` (`findByIdAndAutorEmail`), para no revelar
  qué ids existen.
- Los roles que puede asignar un ADMIN se validan en el backend contra una lista blanca.
- Reglas generales en `SecurityConfig` y `@PreAuthorize` en los métodos. Las reglas más
  específicas van antes y `anyRequest()` siempre la última.
- La clave JWT es fija y se lee de `jwt.secret`. No subir claves ni tokens reales al repositorio.

## Cómo trabajar

- Ejecutar: `./mvnw spring-boot:run` (o desde IntelliJ). El frontend se sirve en `http://localhost:8080`.
- Antes de dar algo por terminado, comprobar los códigos HTTP de cada rol en Postman.
- El alumno debe entender y saber explicar todo el código del backend: explicar los cambios,
  indicar qué archivos se han tocado y no hacer commits ni push sin que se pida.
- Responder en español.
