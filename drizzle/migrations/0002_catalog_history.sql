CREATE FUNCTION kurotech.reject_catalog_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'Immutable catalog identity or source' USING ERRCODE = '23514';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER immutable_source BEFORE UPDATE OR DELETE ON kurotech.technical_sources
FOR EACH ROW EXECUTE FUNCTION kurotech.reject_catalog_change();
--> statement-breakpoint
CREATE TRIGGER stable_model BEFORE UPDATE OF id ON kurotech.models
FOR EACH ROW WHEN (OLD.id IS DISTINCT FROM NEW.id) EXECUTE FUNCTION kurotech.reject_catalog_change();
--> statement-breakpoint
CREATE TRIGGER stable_family BEFORE UPDATE OF id ON kurotech.product_families
FOR EACH ROW WHEN (OLD.id IS DISTINCT FROM NEW.id) EXECUTE FUNCTION kurotech.reject_catalog_change();
--> statement-breakpoint
CREATE FUNCTION kurotech.protect_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.published_at IS NULL THEN
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND
     (NEW.model_id, NEW.revision, NEW.created_by, NEW.created_at)
       IS NOT DISTINCT FROM (OLD.model_id, OLD.revision, OLD.created_by, OLD.created_at)
     AND (OLD.published_at IS NULL OR
       (OLD.withdrawn_at IS NULL AND NEW.withdrawn_at IS NOT NULL AND
        NEW.published_at IS NOT DISTINCT FROM OLD.published_at)) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Create a new specification revision' USING ERRCODE = '23514';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER preserve_revision BEFORE UPDATE OR DELETE ON kurotech.model_spec_revisions
FOR EACH ROW EXECUTE FUNCTION kurotech.protect_revision();
--> statement-breakpoint
-- Serialize edits with publication by locking the same parent row.
CREATE FUNCTION kurotech.require_draft() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  publication timestamptz;
BEGIN
  IF TG_OP = 'UPDATE' AND (OLD.model_id, OLD.revision) IS DISTINCT FROM (NEW.model_id, NEW.revision) THEN
    RAISE EXCEPTION 'Cannot reassign a fact' USING ERRCODE = '23514';
  END IF;
  SELECT published_at INTO publication FROM kurotech.model_spec_revisions
    WHERE model_id = coalesce(NEW.model_id, OLD.model_id)
      AND revision = coalesce(NEW.revision, OLD.revision) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Missing specification revision' USING ERRCODE = '23503';
  END IF;
  IF publication IS NOT NULL THEN
    RAISE EXCEPTION 'Published facts are immutable' USING ERRCODE = '23514';
  END IF;
  RETURN coalesce(NEW, OLD);
END;
$$;
--> statement-breakpoint
CREATE TRIGGER draft_only BEFORE INSERT OR UPDATE OR DELETE ON kurotech.cpu_specs
FOR EACH ROW EXECUTE FUNCTION kurotech.require_draft();
--> statement-breakpoint
CREATE TRIGGER draft_only BEFORE INSERT OR UPDATE OR DELETE ON kurotech.motherboard_specs
FOR EACH ROW EXECUTE FUNCTION kurotech.require_draft();
--> statement-breakpoint
CREATE TRIGGER draft_only BEFORE INSERT OR UPDATE OR DELETE ON kurotech.memory_specs
FOR EACH ROW EXECUTE FUNCTION kurotech.require_draft();
--> statement-breakpoint
CREATE TRIGGER draft_only BEFORE INSERT OR UPDATE OR DELETE ON kurotech.model_inclusions
FOR EACH ROW EXECUTE FUNCTION kurotech.require_draft();
