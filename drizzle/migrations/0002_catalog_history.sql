-- Check populated upgrades before installing the guards. Adjacent intervals are valid.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM (
      SELECT published_at, lag(coalesce(withdrawn_at, 'infinity')) OVER (
        PARTITION BY model_id ORDER BY published_at, withdrawn_at, revision
      ) AS previous_end
      FROM kurotech.model_spec_revisions WHERE published_at IS NOT NULL
    ) AS periods WHERE published_at < previous_end
  ) THEN
    RAISE EXCEPTION 'Overlapping specification revisions' USING ERRCODE = '23514';
  END IF;
END;
$$;
--> statement-breakpoint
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
-- A published specification can precede publication of its commercial model.
UPDATE kurotech.models AS m SET identity_locked = true
WHERE status IN ('published', 'archived') OR EXISTS (
  SELECT 1 FROM kurotech.model_spec_revisions r
  WHERE r.model_id = m.id AND r.published_at IS NOT NULL
);
--> statement-breakpoint
CREATE FUNCTION kurotech.protect_model() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.identity_locked THEN
      RAISE EXCEPTION 'Archive published models' USING ERRCODE = '23514';
    END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND (
    NEW.id IS DISTINCT FROM OLD.id OR
    (OLD.identity_locked AND (
      NOT NEW.identity_locked OR
      (NEW.family_id, NEW.category, NEW.subcategory, NEW.hardware_revision,
       NEW.color, NEW.units_per_kit, NEW.kit_source_id) IS DISTINCT FROM
      (OLD.family_id, OLD.category, OLD.subcategory, OLD.hardware_revision,
       OLD.color, OLD.units_per_kit, OLD.kit_source_id)
    ))
  ) THEN
    RAISE EXCEPTION 'Immutable model identity' USING ERRCODE = '23514';
  END IF;
  NEW.identity_locked := NEW.identity_locked OR NEW.status IN ('published', 'archived');
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER stable_model BEFORE INSERT OR UPDATE OR DELETE ON kurotech.models
FOR EACH ROW EXECUTE FUNCTION kurotech.protect_model();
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
        (NEW.published_at, NEW.published_by) IS NOT DISTINCT FROM (OLD.published_at, OLD.published_by))) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Create a new specification revision' USING ERRCODE = '23514';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER preserve_revision BEFORE UPDATE OR DELETE ON kurotech.model_spec_revisions
FOR EACH ROW EXECUTE FUNCTION kurotech.protect_revision();
--> statement-breakpoint
-- Serialize withdrawal and publication on the same model before reading its history.
CREATE FUNCTION kurotech.publish_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  UPDATE kurotech.models SET identity_locked = true WHERE id = NEW.model_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cannot lock model identity' USING ERRCODE = '23503';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.published_at IS NOT NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.withdrawn_at IS NOT NULL OR EXISTS (
    SELECT 1 FROM kurotech.model_spec_revisions
    WHERE model_id = NEW.model_id AND withdrawn_at > NEW.published_at
  ) THEN
    RAISE EXCEPTION 'Invalid publication interval' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER publish_revision BEFORE INSERT OR UPDATE OF published_at, withdrawn_at ON kurotech.model_spec_revisions
FOR EACH ROW WHEN (NEW.published_at IS NOT NULL) EXECUTE FUNCTION kurotech.publish_revision();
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
