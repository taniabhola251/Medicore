-- MediCore query examples for the configured Unity Catalog schema.
-- Select the catalog and schema used by backend/.env before running these examples.
-- Destructive examples are comments: replace the example IDs only in a disposable test row.

-- SELECT: read an active patient roster.
SELECT p.patient_id, u.full_name, u.email, p.phone, p.registration_date
FROM PATIENTS p
JOIN USERS u ON u.user_id = p.user_id
WHERE u.account_status = 'ACTIVE'
ORDER BY p.registration_date DESC;

-- INSERT: add a department reference row (use a unique ID in a test schema).
-- INSERT INTO DEPARTMENTS (department_id, department_name, description, created_at)
-- VALUES ('dept-example', 'Example Department', 'Temporary SQL example', current_timestamp());

-- UPDATE: change an appointment status by its unique ID.
-- UPDATE APPOINTMENTS SET status = 'CONFIRMED' WHERE appointment_id = 'APT-example';

-- DELETE: remove only a known disposable test appointment.
-- DELETE FROM APPOINTMENTS WHERE appointment_id = 'APT-example';

-- JOIN: show appointment, patient, and assigned doctor details.
SELECT a.appointment_id, p.patient_id, pu.full_name AS patient_name,
       d.doctor_id, du.full_name AS doctor_name, a.appointment_date,
       a.appointment_time, a.status
FROM APPOINTMENTS a
JOIN PATIENTS p ON p.patient_id = a.patient_id
JOIN USERS pu ON pu.user_id = p.user_id
JOIN DOCTORS d ON d.doctor_id = a.doctor_id
JOIN USERS du ON du.user_id = d.user_id;

-- GROUP BY and aggregate functions: appointment counts by status.
SELECT status, COUNT(*) AS appointment_count
FROM APPOINTMENTS
GROUP BY status
ORDER BY appointment_count DESC;

-- GROUP BY and HAVING: departments with at least one active doctor.
SELECT dept.department_name, COUNT(*) AS active_doctors
FROM DOCTORS d
JOIN USERS u ON u.user_id = d.user_id
JOIN DEPARTMENTS dept ON dept.department_id = d.department_id
WHERE d.status = 'ACTIVE' AND u.account_status = 'ACTIVE'
GROUP BY dept.department_name
HAVING COUNT(*) >= 1
ORDER BY active_doctors DESC;

-- Aggregate revenue by payment status.
SELECT payment_status, COUNT(*) AS bill_count, SUM(total_amount) AS billed_total,
       AVG(total_amount) AS average_bill, MIN(bill_date) AS first_bill_date,
       MAX(bill_date) AS latest_bill_date
FROM BILLING
GROUP BY payment_status
ORDER BY billed_total DESC;
