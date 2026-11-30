# MediCore ER diagram

This diagram reflects the tables in [`database/schema.sql`](../database/schema.sql). `PK` and `FK` identify the intended logical keys and references. Databricks Delta may treat constraints as informational, so the backend validates these relationships.

```mermaid
erDiagram
    USERS {
        STRING user_id PK
        STRING full_name
        STRING email
        STRING password_hash
        STRING role
        STRING account_status
        TIMESTAMP created_at
    }

    DEPARTMENTS {
        STRING department_id PK
        STRING department_name
        STRING description
        TIMESTAMP created_at
    }

    DOCTORS {
        STRING doctor_id PK
        STRING user_id FK
        STRING specialization
        STRING department_id FK
        STRING phone
        STRING availability
        STRING status
        TIMESTAMP created_at
    }

    PATIENTS {
        STRING patient_id PK
        STRING user_id FK
        DATE date_of_birth
        STRING gender
        STRING phone
        STRING address
        STRING blood_group
        STRING emergency_contact
        STRING assigned_doctor_id FK
        TIMESTAMP registration_date
    }

    APPOINTMENTS {
        STRING appointment_id PK
        STRING patient_id FK
        STRING doctor_id FK
        DATE appointment_date
        STRING appointment_time
        STRING reason
        STRING status
        TIMESTAMP created_at
    }

    MEDICAL_RECORDS {
        STRING record_id PK
        STRING patient_id FK
        STRING doctor_id FK
        STRING appointment_id FK
        STRING diagnosis
        STRING symptoms
        STRING prescription
        STRING treatment_notes
        DATE consultation_date
        DATE follow_up_date
        TIMESTAMP created_at
    }

    BILLING {
        STRING bill_id PK
        STRING patient_id FK
        STRING appointment_id FK
        DECIMAL consultation_charges
        DECIMAL medicine_charges
        DECIMAL laboratory_charges
        DECIMAL other_charges
        DECIMAL total_amount
        STRING payment_status
        DATE bill_date
        TIMESTAMP created_at
    }

    PATIENT_STATUS_HISTORY {
        STRING status_id PK
        STRING patient_id FK
        STRING previous_status
        STRING new_status
        STRING updated_by FK
        TIMESTAMP updated_at
    }

    USERS ||--o| PATIENTS : "patient profile"
    USERS ||--o| DOCTORS : "doctor profile"
    DEPARTMENTS o|--o{ DOCTORS : classifies
    DOCTORS o|--o{ PATIENTS : "assigned doctor"
    PATIENTS ||--o{ APPOINTMENTS : books
    DOCTORS ||--o{ APPOINTMENTS : attends
    PATIENTS ||--o{ MEDICAL_RECORDS : has
    DOCTORS ||--o{ MEDICAL_RECORDS : writes
    APPOINTMENTS o|--o{ MEDICAL_RECORDS : "may be linked to"
    PATIENTS ||--o{ BILLING : receives
    APPOINTMENTS o|--o{ BILLING : "may be linked to"
    PATIENTS ||--o{ PATIENT_STATUS_HISTORY : tracks
    USERS ||--o{ PATIENT_STATUS_HISTORY : "updates status"
```

The diagram shows intended references. In particular, a doctor profile and patient profile each refer to a user account; the `role` value determines the account type. Appointment links on medical records and bills are optional. The schema does not declare database-enforced primary/foreign key constraints.
