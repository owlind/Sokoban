package net.owlind.sokoban

import io.javalin.Javalin
import io.javalin.http.Cookie
import java.io.File
import java.net.http.HttpClient
import java.net.http.HttpClient.*
import java.net.http.HttpClient.Version.HTTP_1_1
import java.net.http.HttpRequest
import java.net.http.HttpRequest.BodyPublishers
import java.net.http.HttpResponse.*
import java.net.URI
import java.time.Duration
import kotlin.uuid.Uuid
import tools.jackson.module.kotlin.*

import org.jetbrains.exposed.v1.core.*
import org.jetbrains.exposed.v1.datetime.CurrentDateTime
import org.jetbrains.exposed.v1.jdbc.transactions.transaction
import org.jetbrains.exposed.v1.jdbc.SchemaUtils
import org.jetbrains.exposed.v1.jdbc.Database
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.insert

val GH_CLIENT_ID = System.getenv("GH_CLIENT_ID")
    ?: error("GH_CLIENT_ID environment variable is not set")
val GH_CLIENT_SECRET = System.getenv("GH_CLIENT_SECRET")
    ?: error("GH_CLIENT_SECRET environment variable is not set")
const val CF_BASE_URL = "https://cups-carlos-reference-iso.trycloudflare.com"

data class GithubOauthTokenResponse(
    val accessToken: String,
    val tokenType: String,
    val scope: String,
)
data class GithubUserResponse(
    val id: Long,
    val login: String,
)
data class LevelsResponse(
    val name: String,
    val description: String?,
    val levelCount: Int,
    val xsb: String,
)

fun main(args: Array<String>) {
    Database.connect("jdbc:sqlite:sample.db")
    transaction {
        SchemaUtils.create(User, UserAuthentication, UserSession, LevelSequence)
    }

    val seedIndex = args.indexOf("--seed-levels")
    val seedPath = if (seedIndex >= 0) args.getOrNull(seedIndex + 1) else null

    if (seedPath != null) {
        val fileList = File(seedPath).listFiles { file -> file.extension == "xsb" }
            ?: error("$seedPath is not a directory")

        transaction {
            fileList.forEach({ file ->
                val xsb = parseXsb(file)
                LevelSequence.insert {
                    it[name] = xsb.name
                    it[description] = xsb.description
                    it[level_count] = xsb.levelCount
                    it[xsb_data] = xsb.xsbData
                    // it[published_at] = Clock.System.now().toLocalDateTime(TimeZone.UTC)
                    it[published_at] = CurrentDateTime
                }
            })
        }
    }

    val httpClient = HttpClient.newBuilder()
        .version(HTTP_1_1)
        .followRedirects(Redirect.NORMAL)
        .connectTimeout(Duration.ofSeconds(15))
        .build()

    val mapper = jacksonObjectMapper()

    val app = Javalin.create { config ->
        config.routes.get("/") { ctx -> ctx.result("Hello world!") }
        config.routes.get("/auth/github") { ctx ->
            val redirectUri = CF_BASE_URL + "/auth/github/callback"
            val url = "https://github.com/login/oauth/authorize" +
                "?client_id=$GH_CLIENT_ID" +
                "&redirect_uri=$redirectUri" +
                "&scope=read:user"
            ctx.redirect(url)
        }
        config.routes.get("/auth/github/callback") { ctx ->
            // sanity check that we don't already have a session cookie
            val sessionCookie = ctx.cookie("session_id")
            if (sessionCookie != null) {
                val maybeSessionCookie = transaction {
                    UserSession.select(UserSession.user_id, UserSession.session_id)
                        .where(UserSession.session_id eq Uuid.parse(sessionCookie))
                        .firstOrNull()
                }

                if (maybeSessionCookie != null) {
                    // The user already has a valid session, there's no need to sign in again
                    ctx.redirect("/")
                    return@get
                }
            }

            val code = ctx.queryParam("code")
            val error = ctx.queryParam("error")

            val request = HttpRequest.newBuilder()
                .uri(URI.create("https://github.com/login/oauth/access_token"))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .header("Accept", "application/json")
                .POST(BodyPublishers.ofString(
                    "client_id=$GH_CLIENT_ID&client_secret=$GH_CLIENT_SECRET&code=$code"
                ))
                .build()
            val response = httpClient.send(request, BodyHandlers.ofString())
            val obj = mapper.readValue<GithubOauthTokenResponse>(response.body())

            val userRequest = HttpRequest.newBuilder()
                .uri(URI.create("https://api.github.com/user"))
                .header("Authorization", "Bearer ${obj.accessToken}")
                .header("User-Agent", "net.owlind.sokoban")
                .build()
            val userResponse = httpClient.send(userRequest, BodyHandlers.ofString())
            val gh_user: GithubUserResponse = mapper.readValue(userResponse.body())

            val sessionId = transaction {
                val userGhAuth = UserAuthentication.select(
                    UserAuthentication.user_id,
                    UserAuthentication.provider,
                    UserAuthentication.provider_id
                ).where { (UserAuthentication.provider eq AuthenticationProvider.OAUTH_GITHUB) and
                    (UserAuthentication.provider_id eq gh_user.id.toString()) }
                .firstOrNull()

                val userId = if (userGhAuth == null) {
                    // This is a new user, insert some entries
                    val id = User.insert { it[username] = gh_user.login } get User.user_id
                    UserAuthentication.insert {
                        it[user_id] = id
                        it[provider] = AuthenticationProvider.OAUTH_GITHUB
                        it[provider_id] = gh_user.id.toString()
                    }

                    id
                } else {
                    // This is a returning, nothing to do
                    userGhAuth[UserAuthentication.user_id]
                }

                UserSession.insert {
                    it[user_id] = userId
                    it[session_id] = Uuid.random()
                } get UserSession.session_id
            }

            ctx.cookie(Cookie("session_id", sessionId.toString()).apply {
                maxAge = 60 * 60 * 24 * 365
                isHttpOnly = true
                path = "/"
            })
            ctx.redirect("/")
        }
        config.routes.get("/levels") { ctx ->
            val publishedLevels = transaction {
                LevelSequence.select(
                    LevelSequence.name,
                    LevelSequence.description,
                    LevelSequence.level_count,
                    LevelSequence.xsb_data,
                ).where({ LevelSequence.published_at.isNotNull() })
                    .orderBy(LevelSequence.published_at)
                    .map { row -> LevelsResponse(
                        row[LevelSequence.name],
                        row[LevelSequence.description],
                        row[LevelSequence.level_count],
                        row[LevelSequence.xsb_data])}
            }

            ctx.contentType("application/json").result(
                mapper.writeValueAsString(publishedLevels)
            )
        }
    }.start(7070)
}
