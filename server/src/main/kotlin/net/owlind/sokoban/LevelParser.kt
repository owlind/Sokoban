package net.owlind.sokoban

import java.io.File

data class ParsedLevelSequence(val name: String, val description: String?, val levelCount: Int, val xsbData: String)

private val LEVEL_MARKER = Regex(""";\s*\d+""")

fun parseXsb(file: File): ParsedLevelSequence {
    val name = file.nameWithoutExtension
    val xsbData = file.readText()

    var inHeader = true
    var levelCount = 0
    val descriptionLines = mutableListOf<String>()

    for (line in xsbData.lines()) {
        if (line.trimStart().startsWith(";")) {
            if (LEVEL_MARKER.containsMatchIn(line)) {
                levelCount++
                inHeader = false
            } else if (inHeader) {
                descriptionLines.add(line.trimStart().removePrefix(";").trim())
            }
        }
    }

    val description = descriptionLines
        .dropWhile { it.isBlank() }
        .dropLastWhile { it.isBlank() }
        .joinToString("\n")
        .takeIf { it.isNotBlank() }

    return ParsedLevelSequence(name, description, levelCount, xsbData)
}
