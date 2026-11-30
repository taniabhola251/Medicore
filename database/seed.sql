-- Optional reference departments. Safe to re-run; names are matched case-insensitively.
MERGE INTO DEPARTMENTS AS target
USING (SELECT 'dept-general' AS department_id, 'General Medicine' AS department_name, 'Primary and preventive care' AS description UNION ALL
       SELECT 'dept-cardiology', 'Cardiology', 'Heart and vascular care' UNION ALL
       SELECT 'dept-neurology', 'Neurology', 'Brain and nervous system care' UNION ALL
       SELECT 'dept-pediatrics', 'Pediatrics', 'Health care for children' UNION ALL
       SELECT 'dept-orthopedics', 'Orthopedics', 'Bone, joint, and mobility care') AS source
ON lower(target.department_name) = lower(source.department_name)
WHEN NOT MATCHED THEN INSERT (department_id, department_name, description, created_at)
VALUES (source.department_id, source.department_name, source.description, current_timestamp());
