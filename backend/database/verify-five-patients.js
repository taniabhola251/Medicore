import { randomUUID } from 'node:crypto'
import { authenticate, getSessionUser, registerPatient } from '../services/authService.js'
import { ManagementError, getPatient, listPatients } from '../services/managementService.js'
import { execute, closeConnection } from './sql.js'

const created=[]
try{
  const suffix=randomUUID()
  for(let index=1;index<=5;index++){
    created.push(await registerPatient({
      fullName:`MediCore Privacy Test ${index}`,
      email:`medicore-five-${suffix}-${index}@example.invalid`,
      password:`Temporary-${suffix}-${index}-J8!`,
      phone:`000000000${index}`,
      dateOfBirth:'1990-01-01',gender:'Prefer not to say',
      address:'Temporary integration test record',bloodGroup:'Unknown',
    }))
  }
  if(new Set(created.map(item=>item.patientId)).size!==5)throw new Error('Five registrations did not receive unique Patient IDs.')
  const adminList=await listPatients({role:'ADMIN'})
  if(created.some(patient=>!adminList.some(item=>item.patient_id===patient.patientId)))throw new Error('Administrator list did not contain all five patients.')
  for(let index=0;index<created.length;index++){
    const patient=created[index]
    const loggedIn=await authenticate(patient.email,`Temporary-${suffix}-${index+1}-J8!`,'patient')
    const session=await getSessionUser(loggedIn.userId)
    if(session.patientId!==patient.patientId)throw new Error('Patient sign-in was not linked to its own Patient ID.')
  }
  let crossPatientDenied=false
  try{await getPatient({role:'PATIENT',userId:created[0].userId,patientId:created[0].patientId},created[1].patientId)}
  catch(error){crossPatientDenied=error instanceof ManagementError&&error.status===404}
  if(!crossPatientDenied)throw new Error('A patient account could access another patient profile.')
  console.log('PASS: five unique patient registrations, administrator visibility, individual sign-in, and cross-patient privacy isolation.')
}catch(error){console.error(`Five-patient privacy verification failed: ${error.message}`);process.exitCode=1}
finally{
  for(const patient of created){
    await execute('DELETE FROM PATIENT_STATUS_HISTORY WHERE patient_id=?',[patient.patientId]).catch(()=>{})
    await execute('DELETE FROM PATIENTS WHERE patient_id=?',[patient.patientId]).catch(()=>{})
    await execute('DELETE FROM USERS WHERE user_id=?',[patient.userId]).catch(()=>{})
  }
  await closeConnection().catch(()=>{})
}
