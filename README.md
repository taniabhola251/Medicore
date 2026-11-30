# MediCore project structure

This workspace is the MediCore hospital management system. The browser app lives in `frontend/`, the REST API and server-side Databricks integration live in `backend/`, and Delta table DDL and seed SQL live in `database/`.

## Data flow

React browser client -> Express REST API -> Databricks SQL Warehouse -> Unity Catalog Delta tables.

Databricks credentials belong only in the backend environment. The frontend must never connect to Databricks directly.

## Data ownership and access

- `USERS` stores login identity and role.
- `PATIENTS` and `DOCTORS` link a person record to a `USERS` row.
- `APPOINTMENTS` links patients and doctors.
- `MEDICAL_RECORDS` links patients and doctors, with an optional appointment link.
- `BILLING` links patients, with an optional appointment link.
- `PATIENT_STATUS_HISTORY` links a patient and the user making the change.
- `DEPARTMENTS` classifies doctors.

The API must validate relationships because Databricks constraints may be informational. Authorization must use the authenticated identity: patients can access only their own rows, doctors only assigned patients, and administrators receive staff-level access.

## Planned implementation phases

1. Inspect project and establish structure.
2. Landing page, staff and patient login, patient registration UI.
3. Databricks SQL connection and Delta table setup.
4. Authentication and role authorization.
5. Patient and doctor management.
6. Appointment management.
7. Medical records and billing.
8. Treatment status tracking.
9. Databricks-backed dashboards and analytics.
10. End-to-end verification and operating documentation.

## Current status

Phases 1 through 10 are implemented and verified. The React/Vite interface includes the landing page, patient registration and sign-in, staff and patient dashboards, patient/doctor management, appointments, medical records, billing, treatment tracking, and analytics. Databricks is connected at `hospital_management.medicore`; all eight Delta tables and reference departments were initialized. Patient registration, password-hashed authentication, HttpOnly cookie sessions, role separation, and logout use the database. Patient, doctor, and administrator APIs scope data to the authenticated role and identity.

## Run the frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). To create a production build, run `npm run build` from `frontend/`.

## Configure Databricks

1. Copy the root `.env.example` to `backend/.env`.
2. Set the SQL Warehouse server hostname and HTTP path, access token, Unity Catalog catalog, and schema. Keep this file private; it is ignored by Git.
3. From `backend/`, run `npm install` and then `npm run db:init` to test the connection, create the schema and Delta tables, and insert the reference departments.
4. Start the REST API from `backend/` with `npm run dev`.
5. In a second terminal, start the frontend from `frontend/` with `npm run dev`.
6. Create a staff administrator from an interactive terminal: from `backend/`, run `npm run staff:create-admin`. The password is entered masked and is not printed. Patients can register using the Patient Portal.
7. Sign in at the staff or patient portal. Staff open their dashboard and assigned management pages; patients open their private dashboard, appointments, records, bills, and treatment progress.

The Node SQL connector closes each statement operation and session after fetching results. Parameterized statements use the connector's ordinal `?` parameters. Catalog and schema names are validated before being used as SQL identifiers. See [Databricks Node.js SQL Driver](https://docs.databricks.com/aws/en/dev-tools/nodejs-sql-driver) for the supported connection and parameter-binding APIs.

## Authentication verification

From `backend/`, `npm run auth:verify` checks patient registration, password verification, session lookup, and portal role separation against Databricks, then removes its temporary rows. `npm run management:verify` checks patient/doctor records, doctor assignment scope, updates, and deactivation, then removes its temporary rows. The API refuses to start if Databricks is unavailable; it does not fall back to mock or local persistent storage.

`npm run appointments:verify` tests booking, 30-minute overlap rejection, role-scoped appointment lists, doctor confirmation, and patient cancellation, then deletes its synthetic rows. `npm run records:verify` checks medical record access, treatment history, billing totals, and payment status. `npm run dashboard:verify` checks admin, doctor, and patient dashboard queries. `npm run privacy:verify` checks multiple patient accounts and cross-patient access denial. Each script removes its synthetic rows. Appointment time is stored as hospital-local `HH:mm`. Booking uses an overlap check and a guarded Delta insert; simultaneous write conflicts are rechecked and reported instead of silently acknowledged as a booking.

`database/queries.sql` contains example SELECT, INSERT, UPDATE, DELETE, JOIN, GROUP BY, HAVING, and aggregate SQL statements. INSERT/UPDATE/DELETE examples are commented out to avoid accidental data changes.

Databricks Delta operations are atomic per statement, not across multiple tables. When registration or record updates need more than one statement, the API validates references and attempts compensating cleanup or rollback if a later write fails. Referential integrity and email uniqueness are enforced by backend logic because table constraints may not be enforced by the warehouse.

Dashboard cards and charts read SQL aggregates from Databricks. The billing module tracks payment status for academic workflows; it does not process payments or claim that a gateway transaction occurred.
