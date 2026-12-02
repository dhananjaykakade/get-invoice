-- Supabase CLI uses the postgres login for local application and pgTAP connections.
-- Application transactions still explicitly switch to the non-owner invoice_app role.
grant invoice_app to postgres;
