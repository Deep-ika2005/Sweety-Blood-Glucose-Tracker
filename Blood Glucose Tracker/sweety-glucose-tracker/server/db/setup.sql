-- ---------------------------------------------------------------------------
-- Sweety - one-time database bootstrap (run as the PostgreSQL superuser)
--
--   & "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost -f server\db\setup.sql
--
-- Creates a dedicated, non-superuser role plus the development and test
-- databases. Safe to run more than once. Change the password below if you
-- like, but keep server/.env in sync (remember to URL-encode '@' as '%40').
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sweety_user') THEN
    CREATE ROLE sweety_user LOGIN PASSWORD 'Sweety@2026';
  END IF;
END
$$;

SELECT 'CREATE DATABASE sweety_db OWNER sweety_user'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'sweety_db')\gexec

SELECT 'CREATE DATABASE sweety_test_db OWNER sweety_user'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'sweety_test_db')\gexec
