import { AppointmentError, createAppointment, listAppointments, updateAppointment } from '../services/appointmentService.js'

function fail(res, error) {
  if (error instanceof AppointmentError) return res.status(error.status).json({ error: error.message })
  console.error('Appointment request failed:', error.message)
  return res.status(500).json({ error: 'The appointment service is temporarily unavailable.' })
}

export async function appointmentsList(req, res) {
  try { return res.json({ appointments: await listAppointments(req.user) }) } catch (error) { return fail(res, error) }
}

export async function appointmentCreate(req, res) {
  try { return res.status(201).json({ appointment: await createAppointment(req.user, req.body) }) } catch (error) { return fail(res, error) }
}

export async function appointmentUpdate(req, res) {
  try { return res.json({ appointment: await updateAppointment(req.user, req.params.id, req.body) }) } catch (error) { return fail(res, error) }
}

export async function appointmentCancel(req, res) {
  try {
    const patientCancellation = req.user.role === 'PATIENT'
    const result = await updateAppointment(req.user, req.params.id, { status: 'CANCELLED' }, { patientCancellation })
    return res.json({ appointment: result })
  } catch (error) { return fail(res, error) }
}
