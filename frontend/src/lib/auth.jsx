import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { account, SIGNED_OUT } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    account
      .me()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setReady(true))
  }, [])

  useEffect(() => {
    const forget = () => setUser(null)
    window.addEventListener(SIGNED_OUT, forget)
    return () => window.removeEventListener(SIGNED_OUT, forget)
  }, [])

  const login = useCallback(async (username, password) => {
    const data = await account.login(username, password)
    setUser(data.user)
  }, [])

  const logout = useCallback(async () => {
    await account.logout()
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, ready, login, logout }), [user, ready, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
