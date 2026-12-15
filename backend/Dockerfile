# Stage 1: Build the application
FROM maven:3.9.6-eclipse-temurin-17 AS build
WORKDIR /app

# Copy pom.xml and download dependencies first (caches layers for faster builds)
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Copy the source code and build the JAR file
COPY src ./src
RUN mvn clean package -DskipTests

# Stage 2: Run the application
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

# Copy the built JAR from the build stage
COPY --from=build /app/target/*.jar app.jar

# Render provides the port through PORT.
EXPOSE 10000
ENTRYPOINT ["sh", "-c", "exec java -jar app.jar --server.port=${PORT:-10000}"]
