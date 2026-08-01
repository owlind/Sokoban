plugins {
	kotlin("jvm") version "2.4.0"
	application
}

group = "net.owlind.sokoban"
version = "1.0-SNAPSHOT"

repositories {
	mavenCentral()
}

dependencies {
	implementation("io.javalin:javalin:7.2.2")
	implementation("tools.jackson.module:jackson-module-kotlin:3.2.0")
	implementation("org.xerial:sqlite-jdbc:3.51.1.0")
	implementation("org.jetbrains.exposed:exposed-core:1.2.0")
	implementation("org.jetbrains.exposed:exposed-jdbc:1.2.0")
	implementation("org.jetbrains.exposed:exposed-kotlin-datetime:1.2.0")
	implementation("org.slf4j:slf4j-simple:2.0.17")

	testImplementation("org.junit.jupiter:junit-jupiter:6.0.3")
	testImplementation("io.mockk:mockk:1.14.5")
}

application {
	mainClass.set("net.owlind.sokoban.MainKt")
	// mainClass.set("net.owlind.sokoban.DatabaseKt")
}

tasks.test {
	useJUnitPlatform()
}
