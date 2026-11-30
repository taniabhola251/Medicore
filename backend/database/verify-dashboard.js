import { randomUUID } from 'node:crypto'
import { registerPatient } from '../services/authService.js'
import { createDoctor, listDepartments, updatePatient } from '../services/managementService.js'
import { createAppointment } from '../services/appointmentService.js'
import { createBill } from '../services/recordBillingService.js'
import { adminDashboard, doctorDashboard, patientDashboard } from '../services/dashboardService.js'
import { execute, closeConnection } from './sql.js'

let patient
let doctor
let appointment
let bill
try {
  const suffix=randomUUID()
  patient=await registerPatient({fullName:'MediCore Dashboard Verification',email:`medicore-dashboard-${suffix}@example.invalid`,password:`Temporary-${suffix}-H8!`,phone:'0000000000',dateOfBirth:'1990-01-01',gender:'Prefer not to say',address:'Temporary integration test record',bloodGroup:'Unknown'})
  const departments=await listDepartments();if(!departments.length)throw new Error('Reference departments are missing.')
  doctor=await createDoctor({fullName:'MediCore Dashboard Test Doctor',email:`medicore-dashboard-doctor-${suffix}@example.invalid`,password:`Temporary-${suffix}-I9!`,phone:'0000000001',specialization:'Verification',departmentId:departments[0].department_id})
  await updatePatient(patient.patientId,{fullName:patient.fullName,email:patient.email,dateOfBirth:'1990-01-01',gender:'Prefer not to say',phone:'0000000000',address:'Temporary integration test record',bloodGroup:'Unknown',assignedDoctorId:doctor.doctorId})
  const date=new Date(Date.now()+5*86400000).toISOString().slice(0,10)
  appointment=await createAppointment({role:'PATIENT',userId:patient.userId,patientId:patient.patientId},{doctorId:doctor.doctorId,department:doctor.departmentId,appointmentDate:date,appointmentTime:'11:00',reason:'Temporary dashboard check'})
  bill=await createBill({patientId:patient.patientId,consultationCharges:125,medicineCharges:0,laboratoryCharges:0,otherCharges:0})
  const [admin,doctorData,patientData]=await Promise.all([
    adminDashboard(),
    doctorDashboard({role:'DOCTOR',doctorId:doctor.doctorId}),
    patientDashboard({role:'PATIENT',userId:patient.userId,patientId:patient.patientId}),
  ])
  if(Number(admin.summary.total_patients)<1||!admin.patientTrends||!admin.revenueByMonth||!admin.appointmentStatuses.length)throw new Error('Admin analytics query did not return its live summaries and series.')
  if(Number(doctorData.summary.assigned_patients)!==1||!doctorData.upcomingAppointments.some(item=>item.appointment_id===appointment.appointmentId))throw new Error('Doctor dashboard did not return assigned patient and appointment metrics.')
  if(patientData.patient.patient_id!==patient.patientId||patientData.nextAppointment?.appointment_id!==appointment.appointmentId||Number(patientData.summary.pending_bills)!==1||patientData.currentTreatmentStatus!=='Appointment Requested')throw new Error('Patient dashboard did not return only the authenticated patient summary.')
  console.log('PASS: live admin analytics, doctor assignment metrics, and authenticated patient dashboard summary.')
}catch(error){console.error(`Dashboard verification failed: ${error.message}`);process.exitCode=1}
finally{
  if(bill?.billId)await execute('DELETE FROM BILLING WHERE bill_id=?',[bill.billId]).catch(()=>{})
  if(appointment?.appointmentId)await execute('DELETE FROM APPOINTMENTS WHERE appointment_id=?',[appointment.appointmentId]).catch(()=>{})
  if(patient?.patientId){await execute('DELETE FROM PATIENT_STATUS_HISTORY WHERE patient_id=?',[patient.patientId]).catch(()=>{});await execute('DELETE FROM PATIENTS WHERE patient_id=?',[patient.patientId]).catch(()=>{})}
  if(doctor?.doctorId)await execute('DELETE FROM DOCTORS WHERE doctor_id=?',[doctor.doctorId]).catch(()=>{})
  if(patient?.userId)await execute('DELETE FROM USERS WHERE user_id=?',[patient.userId]).catch(()=>{})
  if(doctor?.userId)await execute('DELETE FROM USERS WHERE user_id=?',[doctor.userId]).catch(()=>{})
  await closeConnection().catch(()=>{})
}
