package net.owlind.sokoban

import org.jetbrains.exposed.v1.core.Table
import org.jetbrains.exposed.v1.core.dao.id.*
import org.jetbrains.exposed.v1.core.greater
import org.jetbrains.exposed.v1.datetime.*
import org.jetbrains.exposed.v1.jdbc.Database
import org.jetbrains.exposed.v1.jdbc.SchemaUtils
import org.jetbrains.exposed.v1.jdbc.transactions.transaction

object User : Table("user_") {
    val user_id = uuid("user_id").autoGenerate()
    val username = text("username")
    val created_at = datetime("created_at").defaultExpression(CurrentDateTime)

    override val primaryKey = PrimaryKey(user_id)
}

enum class AuthenticationProvider {
    OAUTH_GITHUB
}

object UserAuthentication : Table("user_authentication") {
    val user_id = reference("user_id", User.user_id)
    val provider = enumeration<AuthenticationProvider>("provider")
    val provider_id = text("provider_id")
    val provider_metadata = text("provider_metadata").nullable()
    val created_at = datetime("created_at").defaultExpression(CurrentDateTime)

    override val primaryKey = PrimaryKey(user_id, provider)
}

object UserSession : Table("user_sessions") {
    val user_id = reference("user_id", User.user_id)
    val session_id = uuid("session_id")
    val created_at = datetime("created_at").defaultExpression(CurrentDateTime)

    override val primaryKey = PrimaryKey(session_id)
}

object LevelSequence : Table("level_sequence") {
    val name = text("name")
    val description = text("description").nullable()
    val level_count = integer("level_count")
    val xsb_data = text("xsb_data")
    val published_at = datetime("published_at").nullable()
    val created_at = datetime("created_at").defaultExpression(CurrentDateTime)

    override val primaryKey = PrimaryKey(name)
}

object LevelProgress : Table("level_progress") {
    val user_id = reference("user_id", User.user_id)
    val sequence_name = reference("level_name", LevelSequence.name)
    val max_level = integer("max_level").check { it greater 0 }

    override val primaryKey = PrimaryKey(user_id, sequence_name)
}

object UserSettings : Table("user_settings") {
    val user_id = reference("user_id", User.user_id)
    val color_scheme = text("color_scheme")
    val key_scheme = text("key_scheme")

    override val primaryKey = PrimaryKey(user_id)
}

// Comment from claude about foreign composite key - Exposed weirdness:
//
// One implementation note worth flagging before you write the UserProgress table: referencing a composite PK from another table (the (name, level_index) pair on Level) requires a composite foreign key. Exposed 1.2.0 supports this but the syntax is a bit awkward — you'd define the columns individually and then wire up the FK via an init block or the foreignKey() DSL, rather than the cleaner reference(...) shorthand. Alternatively, UserProgress could just hold sequence_name and level_index as plain columns with a composite PK of (user_id, sequence_name, level_index), which implicitly enforces the constraint at the application level without a declared FK. Less rigorous but simpler Exposed code. Up to you how strict you want the DB-level constraint to be.
