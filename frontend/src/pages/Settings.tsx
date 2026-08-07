import { Header } from "../components/header"
import { useSettings, COLOR_THEMES, KEY_SCHEMES } from "../main"

import type { ColorTheme, KeyScheme } from "../main"

const KEY_SCHEME_NAME: Record<KeyScheme, string> = {
  wasd: "Gaming (wasd)",
  hjkl: "Vim (hjkl)",
  arrows: "Arrows (default)",
} as const

const SettingsPage = () => {
  const { settings, setColorTheme, setKeyScheme } = useSettings()

  return (
    <>
      <Header />
      <form id="settings-form">
        <label>
          Theme
          <select
            name="colortheme"
            value={settings.colorTheme}
            onChange={(t) => setColorTheme(t.target.value as ColorTheme)}
          >
            {COLOR_THEMES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <p />
        <label>
          Key Scheme
          <select
            name="keyscheme"
            value={settings.keyScheme}
            onChange={(t) => setKeyScheme(t.target.value as KeyScheme)}
          >
            {KEY_SCHEMES.map((t) => (
              <option key={t} value={t}>
                {KEY_SCHEME_NAME[t]}
              </option>
            ))}
          </select>
        </label>
      </form>
    </>
  )
}

export default SettingsPage
