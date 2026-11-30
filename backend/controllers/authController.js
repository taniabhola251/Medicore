import { AuthError, authenticate, getSessionUser, registerPatient } from '../services/authService.js'
import { clearSessionCookie, createSessionCookie } from '../middleware/auth.js'

function sendError(res, error) {
  if (error instanceof AuthError) return res.status(error.status).json({ error: error.message })
  console.error('Authentication request failed:', error.message)
  return res.status(500).json({ error: 'Authentication service is temporarily unavailable.' })
}

export async function register(req, res) {
  try {
    const user = await registerPatient(req.body)
    createSessionCookie(res, user)
    return res.status(201).json({ user, message: 'Account created successfully.' })
  } catch (error) {
    return sendError(res, error)
  }
}

export async function login(req, res) {
  try {
    const user = await authenticate(req.body.email, req.body.password, req.body.portal)
    createSessionCookie(res, user)
    return res.json({ user, message: 'Signed in successfully.' })
  } catch (error) {
    return sendError(res, error)
  }
}

export function logout(_req, res) {
  clearSessionCookie(res)
  return res.status(204).end()
}

export async function currentUser(req, res) {
  try {
    const user = await getSessionUser(req.user.userId)
    if (!user) {
      clearSessionCookie(res)
      return res.status(401).json({ error: 'Your account is unavailable. Please contact the hospital.' })
    }
    return res.json({ user })
  } catch (error) {
    return sendError(res, error)
  }
}
