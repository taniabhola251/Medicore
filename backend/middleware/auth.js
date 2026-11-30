import jwt from 'jsonwebtoken'
import { execute } from '../database/sql.js'
import { getAppConfig } from '../config/env.js'

export const SESSION_COOKIE = 'medicore_session'

export function createSessionCookie(res, user) {
  const { jwtSecret, cookieSecure } = getAppConfig()
  const token = jwt.sign({ sub: user.userId ?? user.user_id }, jwtSecret, { expiresIn: '8h', issuer: 'medicore' })
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: 'strict',
    path: '/',
    maxAge: 8 * 60 * 60 * 1000,
  })
}

export function clearSessionCookie(res) {
  const { cookieSecure } = getAppConfig()
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: cookieSecure, sameSite: 'strict', path: '/' })
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE]
    if (!token) return res.status(401).json({ error: 'Sign in to continue.' })
    const { jwtSecret } = getAppConfig()
    const claims = jwt.verify(token, jwtSecret, { issuer: 'medicore' })
    const rows = await execute(
      `SELECT u.user_id, u.full_name, u.email, u.role, u.account_status,
              p.patient_id, d.doctor_id
       FROM USERS u
       LEFT JOIN PATIENTS p ON p.user_id = u.user_id
       LEFT JOIN DOCTORS d ON d.user_id = u.user_id
       WHERE u.user_id = ? LIMIT 1`,
      [claims.sub],
    )
    const user = rows[0]
    if (!user || user.account_status !== 'ACTIVE') {
      clearSessionCookie(res)
      return res.status(401).json({ error: 'Your account is unavailable. Please contact the hospital.' })
    }
    req.user = {
      userId: user.user_id,
      fullName: user.full_name,
      email: user.email,
      role: user.role,
      patientId: user.patient_id ?? null,
      doctorId: user.doctor_id ?? null,
    }
    next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError' || error.name === 'NotBeforeError') {
      clearSessionCookie(res)
      return res.status(401).json({ error: 'Your session has expired. Please sign in again.' })
    }
    next(error)
  }
}

export function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Sign in to continue.' })
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'You do not have permission to access this resource.' })
    next()
  }
}
