-- 008: Species catalog compatibility
--
-- The Timberloop SPA grades its 101-species catalog with four rarities
-- (starter / common / rare / legendary). The original constraint only allowed
-- three, so seeding the real catalog failed. Widen the vocabulary.

BEGIN;

ALTER TABLE species_catalog DROP CONSTRAINT IF EXISTS species_catalog_rarity_ck;

ALTER TABLE species_catalog
  ADD CONSTRAINT species_catalog_rarity_ck
  CHECK (rarity = ANY (ARRAY['starter'::text, 'common'::text, 'rare'::text, 'legendary'::text]));

COMMIT;
