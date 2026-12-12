
# ============ ETAPA 1: COMPILAR (build) ============
# Imagen oficial con Maven + JDK 21 (compilador incluido) para generar el .jar
FROM maven:3.9-eclipse-temurin-21 AS build

# Carpeta de trabajo dentro del contenedor
WORKDIR /app

# Copiamos primero el pom.xml y descargamos las dependencias.
# Así Docker las guarda en caché y no las vuelve a descargar si solo cambia el código.
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Copiamos el código (backend y frontend) y generamos el .jar sin ejecutar tests
# (los tests intentarían conectarse a una BD que aquí no existe)
COPY src src
COPY frontend frontend
RUN mvn clean package -DskipTests -B

# ============ ETAPA 2: EJECUTAR (run) ============
# Imagen más ligera: solo el JRE 21 (lo justo para ejecutar Java, sin compilador ni Maven)
FROM eclipse-temurin:21-jre

WORKDIR /app

# Copiamos SOLO el .jar generado en la etapa anterior
COPY --from=build /app/target/*.jar app.jar

# Puerto que usa la aplicación (Render en realidad lo indica con la variable PORT)
EXPOSE 8080

# Comando que se ejecuta al arrancar el contenedor
ENTRYPOINT ["java", "-jar", "app.jar"]
