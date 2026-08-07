import {
  StrictMode,
  createContext,
  useState,
  useEffect,
  useContext,
} from "react"
import { createRoot } from "react-dom/client"
import Index from "./pages/Index"
import Levels from "./pages/Levels"
import Settings from "./pages/Settings"
import { createBrowserRouter, Navigate, RouterProvider } from "react-router"

import type { ReactNode } from "react"

type Auth =
  | "unauthorized"
  | {
      userId: string
      userName: string
    }

const AuthContext = createContext<Auth>("unauthorized")

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [auth, setAuth] = useState<Auth>("unauthorized")

  useEffect(() => {
    fetch("/api/me", { credentials: "include" })
      .then((r) => {
        if (r.status === 204) {
          return "unauthorized"
        }
        return r.json()
      })
      .then(setAuth)
  })

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

type Levels = {
  name: string
  description: string
  levelCount: number
  xsb: string
}[]

const LevelsContext = createContext<Levels>([])

export const LevelsProvider = ({ children }: { children: ReactNode }) => {
  const [levels, setLevels] = useState([])

  useEffect(() => {
    fetch("/api/levels")
      .then((r) => r.json())
      .then(setLevels)
  }, [])

  return (
    <LevelsContext.Provider value={levels}>{children}</LevelsContext.Provider>
  )
}

export const useLevels = () => useContext(LevelsContext)

export const COLOR_THEMES = ["oliviban", "gruvbox"] as const
export type ColorTheme = (typeof COLOR_THEMES)[number]

export const ACTIONS = ["moveLeft", "moveUp", "moveDown", "moveRight"] as const
export type Action = (typeof ACTIONS)[number]

export const KEY_SCHEMES = ["arrows", "wasd", "hjkl"] as const
export type KeyScheme = (typeof KEY_SCHEMES)[number]

export const SCHEME_KEYBINDS: Record<KeyScheme, Record<Action, string>> = {
  arrows: {
    moveLeft: "ArrowLeft",
    moveUp: "ArrowUp",
    moveDown: "ArrowDown",
    moveRight: "ArrowRight",
  },
  wasd: {
    moveLeft: "a",
    moveUp: "w",
    moveDown: "s",
    moveRight: "d",
  },
  hjkl: {
    moveLeft: "h",
    moveUp: "k",
    moveDown: "j",
    moveRight: "l",
  },
}

type Settings = {
  colorTheme: ColorTheme
  keyScheme: KeyScheme
}

const defaultSettings: Settings = {
  colorTheme: "oliviban",
  keyScheme: "hjkl",
}

export const SettingsContext = createContext<{
  settings: Settings
  setColorTheme: (theme: ColorTheme) => void
  setKeyScheme: (scheme: KeyScheme) => void
}>({
  settings: defaultSettings,
  setColorTheme: (_) => null,
  setKeyScheme: (_) => null,
})

export const SettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<Settings>(defaultSettings)
  const setColorTheme = (colorTheme: ColorTheme) =>
    setSettings({
      ...settings,
      colorTheme,
    })

  const setKeyScheme = (keyScheme: KeyScheme) =>
    setSettings({
      ...settings,
      keyScheme,
    })

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", settings.colorTheme)
  }, [settings.colorTheme])

  return (
    <SettingsContext.Provider value={{ settings, setColorTheme, setKeyScheme }}>
      {children}
    </SettingsContext.Provider>
  )
}

export const useSettings = () => useContext(SettingsContext)

const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/Microban_155/0" replace /> },
  { path: "/:sequenceName/:levelNumber?", Component: Index },
  {
    path: "/levels",
    element: <Levels />,
  },
  { path: "/settings", element: <Settings /> },
])

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <SettingsProvider>
        <LevelsProvider>
          <RouterProvider router={router} />
        </LevelsProvider>
      </SettingsProvider>
    </AuthProvider>
  </StrictMode>,
)
