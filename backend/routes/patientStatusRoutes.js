import { Router } from 'express'
import { statusForPatient, statusUpdate } from '../controllers/patientStatusController.js'
import { requireAuth, requireRoles } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)
router.get('/:patientId', requireRoles('ADMIN', 'DOCTOR', 'PATIENT'), statusForPatient)
router.post('/', requireRoles('ADMIN', 'DOCTOR'), statusUpdate)

export default router
