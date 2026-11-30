-- MediCore relational model on Databricks Delta and Unity Catalog.
-- Catalog/schema are selected by backend/.env before applying these table definitions.
-- IDs and references are validated by the API because Delta constraints may be informational.

CREATE TABLE IF NOT EXISTS USERS (
  user_id STRING NOT NULL,
  full_name STRING NOT NULL,
  email STRING NOT NULL,
  password_hash STRING NOT NULL,
  role STRING NOT NULL,
  account_status STRING NOT NULL,
  created_at TIMESTAMP NOT NULL
) USING DELTA;

CREATE TABLE IF NOT EXISTS DEPARTMENTS (
  department_id STRING NOT NULL,
  department_name STRING NOT NULL,
  description STRING,
  created_at TIMESTAMP NOT NULL
) USING DELTA;

CREATE TABLE IF NOT EXISTS DOCTORS (
  doctor_id STRING NOT NULL,
  user_id STRING NOT NULL,
  specialization STRING,
  department_id STRING,
  phone STRING,
  availability STRING,
  status STRING NOT NULL,
  created_at TIMESTAMP NOT NULL
) USING DELTA;

CREATE TABLE IF NOT EXISTS PATIENTS (
  patient_id STRING NOT NULL,
  user_id STRING NOT NULL,
  date_of_birth DATE,
  gender STRING,
  phone STRING,
  address STRING,
  blood_group STRING,
  emergency_contact STRING,
  assigned_doctor_id STRING,
  registration_date TIMESTAMP NOT NULL
) USING DELTA;

CREATE TABLE IF NOT EXISTS APPOINTMENTS (
  appointment_id STRING NOT NULL,
  patient_id STRING NOT NULL,
  doctor_id STRING NOT NULL,
  appointment_date DATE NOT NULL,
  appointment_time STRING NOT NULL,
  reason STRING,
  status STRING NOT NULL,
  created_at TIMESTAMP NOT NULL
) USING DELTA;

CREATE TABLE IF NOT EXISTS MEDICAL_RECORDS (
  record_id STRING NOT NULL,
  patient_id STRING NOT NULL,
  doctor_id STRING NOT NULL,
  appointment_id STRING,
  diagnosis STRING,
  symptoms STRING,
  prescription STRING,
  treatment_notes STRING,
  consultation_date DATE NOT NULL,
  follow_up_date DATE,
  created_at TIMESTAMP NOT NULL
) USING DELTA;

CREATE TABLE IF NOT EXISTS BILLING (
  bill_id STRING NOT NULL,
  patient_id STRING NOT NULL,
  appointment_id STRING,
  consultation_charges DECIMAL(12,2) NOT NULL,
  medicine_charges DECIMAL(12,2) NOT NULL,
  laboratory_charges DECIMAL(12,2) NOT NULL,
  other_charges DECIMAL(12,2) NOT NULL,
  total_amount DECIMAL(12,2) NOT NULL,
  payment_status STRING NOT NULL,
  bill_date DATE NOT NULL,
  created_at TIMESTAMP NOT NULL
) USING DELTA;

CREATE TABLE IF NOT EXISTS PATIENT_STATUS_HISTORY (
  status_id STRING NOT NULL,
  patient_id STRING NOT NULL,
  previous_status STRING,
  new_status STRING NOT NULL,
  updated_by STRING NOT NULL,
  updated_at TIMESTAMP NOT NULL
) USING DELTA;
