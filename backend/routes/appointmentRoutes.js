import { Router } from 'express'
import { appointmentCancel, appointmentCreate, appointmentsList, appointmentUpdate } from '../controllers/appointmentController.js'
import { requireAuth, requireRoles } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)
router.get('/', appointmentsList)
router.post('/', requireRoles('ADMIN', 'PATIENT'), appointmentCreate)
router.put('/:id', requireRoles('ADMIN', 'DOCTOR'), appointmentUpdate)
router.delete('/:id', requireRoles('ADMIN', 'DOCTOR', 'PATIENT'), appointmentCancel)

export default router
