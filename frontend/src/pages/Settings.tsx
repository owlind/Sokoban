import { Header } from "../components/header"
import { useSettings, THEMES } from "../main"

import type { Theme } from "../main"

const SettingsPage = () => {
  const { settings, setTheme } = useSettings()

  return (
    <>
      <Header />
      <form id="settings-form">
        <label>
          Theme
          <select
            name="theme"
            value={settings.theme}
            onChange={(t) => setTheme(t.target.value as Theme)}
          >
            {THEMES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </form>
    </>
  )
}

export default SettingsPage
