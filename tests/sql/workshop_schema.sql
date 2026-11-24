-- Ejecutar solo después de 001_workshop_schema.sql en una rama de desarrollo.
-- Los datos de prueba se descartan con ROLLBACK.
BEGIN;

DO $$
DECLARE
  author uuid := gen_random_uuid();
  technician uuid := gen_random_uuid();
  first_customer uuid := gen_random_uuid();
  second_customer uuid := gen_random_uuid();
  vehicle uuid := gen_random_uuid();
  visit uuid := gen_random_uuid();
  report uuid := gen_random_uuid();
  status_count integer;
BEGIN
  INSERT INTO profiles (id, auth_user_id, full_name) VALUES
    (author, 'test-author-' || author::text, 'Autor de prueba'),
    (technician, 'test-technician-' || technician::text, 'Técnico de prueba');
  INSERT INTO customers (id, full_name) VALUES
    (first_customer, 'Cliente de prueba 1'),
    (second_customer, 'Cliente de prueba 2');
  INSERT INTO vehicles (id, plate, model)
  VALUES (vehicle, 'T' || substr(replace(vehicle::text, '-', ''), 1, 11), 'Modelo de prueba');

  INSERT INTO vehicle_customers (vehicle_id, customer_id, valid_from)
  VALUES (vehicle, first_customer, current_date);
  BEGIN
    INSERT INTO vehicle_customers (vehicle_id, customer_id, valid_from)
    VALUES (vehicle, second_customer, current_date);
    RAISE EXCEPTION 'Se permitió un segundo propietario vigente';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
  UPDATE vehicle_customers SET valid_until = current_date
  WHERE vehicle_id = vehicle AND customer_id = first_customer;
  INSERT INTO vehicle_customers (vehicle_id, customer_id, valid_from)
  VALUES (vehicle, second_customer, current_date);

  INSERT INTO workshop_visits (id, vehicle_id, customer_id, received_by, entry_reason)
  VALUES (visit, vehicle, second_customer, author, 'Prueba de recepción');
  SELECT count(*) INTO status_count FROM visit_status_history
  WHERE visit_id = visit AND status = 'received' AND changed_by = author;
  IF status_count <> 1 THEN
    RAISE EXCEPTION 'La visita debe crear exactamente un estado inicial';
  END IF;

  INSERT INTO technical_reports (id, visit_id, author_id, technician_id, service_date)
  VALUES (report, visit, author, technician, current_date);
  IF NOT EXISTS (SELECT 1 FROM technical_reports WHERE id = report AND author_id <> technician_id) THEN
    RAISE EXCEPTION 'El autor y el técnico deben poder ser distintos';
  END IF;
  BEGIN
    INSERT INTO technical_reports (author_id, technician_id, service_date)
    VALUES (author, technician, current_date);
    RAISE EXCEPTION 'Se permitió un informe sin visita';
  EXCEPTION WHEN not_null_violation THEN
    NULL;
  END;

  INSERT INTO service_maintenance_details (report_id, service_summary)
  VALUES (report, 'Mantenimiento de prueba');
  IF EXISTS (SELECT 1 FROM service_maintenance_details WHERE report_id = report AND is_public) THEN
    RAISE EXCEPTION 'El mantenimiento no debe ser público por defecto';
  END IF;
  RAISE NOTICE 'Comprobaciones del esquema completadas';
END;
$$;

ROLLBACK;
