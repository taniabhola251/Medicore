import { getPatientStatus, PatientStatusError, updatePatientStatus } from '../services/patientStatusService.js'

function fail(res, error) {
  if (error instanceof PatientStatusError) return res.status(error.status).json({ error: error.message })
  console.error('Treatment status request failed:', error.message)
  return res.status(500).json({ error: 'The treatment status service is temporarily unavailable.' })
}

export async function statusForPatient(req, res) {
  try { return res.json(await getPatientStatus(req.user, req.params.patientId)) } catch (error) { return fail(res, error) }
}

export async function statusUpdate(req, res) {
  try { return res.json(await updatePatientStatus(req.user, req.params.patientId, req.body.newStatus)) } catch (error) { return fail(res, error) }
}
