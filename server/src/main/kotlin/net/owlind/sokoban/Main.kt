package net.owlind.sokoban

import io.javalin.Javalin
import io.javalin.http.BadRequestResponse
import io.javalin.http.Context
import io.javalin.http.Cookie
import io.javalin.http.HttpStatus
import io.javalin.http.UnauthorizedResponse
import io.javalin.http.staticfiles.Location
import net.owlind.sokoban.UserSettings.color_scheme
import net.owlind.sokoban.UserSettings.key_scheme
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
import org.jetbrains.exposed.v1.jdbc.batchUpsert
import org.jetbrains.exposed.v1.jdbc.deleteReturning
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.upsert
import org.jetbrains.exposed.v1.jdbc.upsertReturning
import kotlin.math.max

val GH_CLIENT_ID = System.getenv("GH_CLIENT_ID")
    ?: error("GH_CLIENT_ID environment variable is not set")
val GH_CLIENT_SECRET = System.getenv("GH_CLIENT_SECRET")
    ?: error("GH_CLIENT_SECRET environment variable is not set")
// const val CF_BASE_URL = "https://cet-jvc-springfield-polymer.trycloudflare.com"
const val CF_BASE_URL = "http://localhost:7070"

data class GithubOauthTokenResponse(
    val access_token: String,
    val token_type: String,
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

data class ProgressResponse(
    val sequences: List<SequenceProgress>
) {
    data class SequenceProgress(val name: String, val highestCompleted: Int)
}

data class SettingsResponse(
    val colorTheme: String,
    val keyScheme: String,
)

fun requireSession(ctx: Context): Uuid {
    val sessionId = ctx.cookie("session_id") ?: throw UnauthorizedResponse()

    return transaction {
        UserSession
            .select(UserSession.user_id)
            .where(UserSession.session_id eq Uuid.parse(sessionId))
            .firstNotNullOfOrNull { row -> row[UserSession.user_id]}
            ?: throw UnauthorizedResponse()
    }
}

data class MeResponse(
    val userId: String,
    val userName: String,
)

fun main(args: Array<String>) {
    Database.connect("jdbc:sqlite:sample.db")
    transaction {
        SchemaUtils.create(User, UserAuthentication, UserSession, LevelSequence, LevelProgress, UserSettings)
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
        config.routes.get("/auth/github") { ctx ->
            val redirectUri = "$CF_BASE_URL/auth/github/callback"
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
                .header("Authorization", "Bearer ${obj.access_token}")
                .header("User-Agent", "net.owlind.sokoban")
                .build()
            val userResponse = httpClient.send(userRequest, BodyHandlers.ofString())
            val ghUser: GithubUserResponse = mapper.readValue(userResponse.body())

            val sessionId = transaction {
                val userGhAuth = UserAuthentication.select(
                    UserAuthentication.user_id,
                    UserAuthentication.provider,
                    UserAuthentication.provider_id
                ).where { (UserAuthentication.provider eq AuthenticationProvider.OAUTH_GITHUB) and
                    (UserAuthentication.provider_id eq ghUser.id.toString()) }
                .firstOrNull()

                val userId = if (userGhAuth == null) {
                    // This is a new user, insert some entries
                    val id = User.insert { it[username] = ghUser.login } get User.user_id
                    UserAuthentication.insert {
                        it[user_id] = id
                        it[provider] = AuthenticationProvider.OAUTH_GITHUB
                        it[provider_id] = ghUser.id.toString()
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
        config.routes.get("/auth/signout") { ctx ->
            val sessionId = requireSession(ctx);

            println("test")

            transaction {
                UserSession.deleteWhere { session_id eq sessionId }
            }
            ctx.removeCookie("session_id")

            ctx.redirect("/")
        }
        config.routes.get("/api/me") { ctx ->
            val sessionId = ctx.cookie("session_id")

            if (sessionId == null) {
                ctx.status(HttpStatus.NO_CONTENT)
                return@get;
            }

            val response = transaction {
                (User innerJoin UserSession)
                    .select(User.user_id, User.username)
                    .where{ UserSession.session_id eq Uuid.parse(sessionId) }
                    .map({ MeResponse(it[User.user_id].toString(), it[User.username])})
                    .firstOrNull()
                    ?: throw UnauthorizedResponse()
            }

            ctx.contentType("application/json")
                .result(mapper.writeValueAsString(response))
        }
        config.routes.get("/api/levels") { ctx ->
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
        config.routes.get("/api/progress") { ctx ->
            val userId = requireSession(ctx)

            val progress = transaction {
                LevelProgress
                    .select(LevelProgress.sequence_name, LevelProgress.max_level)
                    .where { LevelProgress.user_id eq userId }
                    .map { row -> ProgressResponse.SequenceProgress(
                        row[LevelProgress.sequence_name],
                        row[LevelProgress.max_level]
                    )}
            }

            ctx.contentType("application/json").result(mapper.writeValueAsString(
                ProgressResponse(progress)
            ))
        }
        config.routes.put("/api/progress") { ctx ->
            val userId = requireSession(ctx)

            val progress = transaction {
                val storedProgress: Map<String, Pair<Int, Int?>> = (LevelSequence leftJoin LevelProgress)
                    .select (
                        LevelSequence.name,
                        LevelSequence.level_count,
                        LevelProgress.max_level)
                    .where { LevelSequence.published_at.isNotNull() and (LevelProgress.user_id eq userId) or LevelProgress.user_id.isNull() }
                    .associate { row ->
                        row[LevelSequence.name] to
                                (row[LevelSequence.level_count] to row[LevelProgress.max_level])
                    }

                val queryProgress = mapper.readValue<ProgressResponse>(ctx.body())

                // Validate the query
                queryProgress.sequences.forEach { level ->
                    if (level.name !in storedProgress.keys) {
                        throw BadRequestResponse()
                    }

                    val maxLevel = storedProgress[level.name]!!.first
                    if (level.highestCompleted !in 0..maxLevel) {
                        throw BadRequestResponse()
                    }
                }

                // All level names in query are valid levels, and the level ranges are valid
                val queryNames = queryProgress.sequences.associate { it.name to it.highestCompleted }
                val mergedProgress = storedProgress
                    .filter { (name, value) -> value.second != null || name in queryNames.keys }
                    .map { (name, value) -> name to max(value.second ?: 0, queryNames[name] ?: 0) }

                LevelProgress.batchUpsert(mergedProgress) { (name, value) ->
                    this[LevelProgress.user_id] = userId
                    this[LevelProgress.sequence_name] = name
                    this[LevelProgress.max_level] = value
                }

                mergedProgress
            }

            ctx.contentType("application/json").result(mapper.writeValueAsString(
                ProgressResponse(progress.map { (name, level) -> ProgressResponse.SequenceProgress(name, level) })
            ))
        }
        config.routes.get("/api/settings") { ctx ->
            val userId = requireSession(ctx);

            val settings = transaction {
                UserSettings.select(
                    UserSettings.user_id,
                    UserSettings.color_scheme,
                    UserSettings.key_scheme
                )
                    .where({ UserSettings.user_id eq userId })
                    .map({ row -> SettingsResponse(row[color_scheme], row[key_scheme])})
                    .firstOrNull()
                    ?: SettingsResponse("oliviban", "arrows")
            }

            ctx.contentType("application/json").result(mapper.writeValueAsString(
                settings
            ))
        }
        config.routes.put("/api/settings") { ctx ->
            val userId = requireSession(ctx)

            val settings: SettingsResponse = mapper.readValue(ctx.body());

            val persistedSettings = transaction {
                UserSettings.upsertReturning {
                    it[user_id] = userId
                    it[color_scheme] = settings.colorTheme
                    it[key_scheme] = settings.keyScheme
                }
                    .map({ row -> SettingsResponse(row[color_scheme], row[key_scheme])})
                    .first()
            }

            ctx.contentType("application/json").result(mapper.writeValueAsString(persistedSettings))
        }
        config.staticFiles.add { sf ->
            sf.hostedPath = "/"
            sf.directory = "/home/olivia/projects/sokoban/frontend/dist"
            sf.location = Location.EXTERNAL
        }
        config.spaRoot.addHandler("/") { ctx ->
            ctx.html(File("/home/olivia/projects/sokoban/frontend/dist/index.html").readText())
        }
    }.start(7070)
}
