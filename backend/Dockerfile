# Soz Publishing - the API.
# Two stages: Maven builds the jar, a plain JRE runs it. The image carries no build tools and
# no source, and it never runs as root.

FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build

# The dependencies change far less often than the code, so they get their own layer.
COPY pom.xml ./
RUN mvn -B -q dependency:go-offline

COPY src ./src
RUN mvn -B -q package -DskipTests \
    && mv target/soz-api-1.0.0.jar /build/soz-api.jar

FROM eclipse-temurin:21-jre
WORKDIR /app

# curl is there for the health check only; the actuator answers on /actuator/health.
RUN apt-get update \
    && apt-get install --yes --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# A user of its own. The uploads live on a mounted volume that belongs to the same id.
RUN groupadd --system --gid 10001 soz \
    && useradd --system --uid 10001 --gid soz --home /app --shell /usr/sbin/nologin soz \
    && mkdir -p /app/var/storage \
    && chown -R soz:soz /app

COPY --from=build --chown=soz:soz /build/soz-api.jar /app/soz-api.jar

USER soz
EXPOSE 8080
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70 -Duser.timezone=UTC"

# Compose waits for this before it starts the renderer, so the first page never meets a dead API.
HEALTHCHECK --interval=15s --timeout=5s --start-period=90s --retries=10 \
    CMD curl --fail --silent http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-jar", "/app/soz-api.jar"]
