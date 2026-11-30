import { Router } from 'express'
import { adminDashboardController, doctorDashboardController, patientDashboardController } from '../controllers/dashboardController.js'
import { requireAuth, requireRoles } from '../middleware/auth.js'

const router=Router()
router.use(requireAuth)
router.get('/admin',requireRoles('ADMIN'),adminDashboardController)
router.get('/doctor',requireRoles('DOCTOR'),doctorDashboardController)
router.get('/patient',requireRoles('PATIENT'),patientDashboardController)
export default router
