-- Wikidata CC0 pilot. Apply 038_catalog_aliases.sql first.
-- https://www.wikidata.org/wiki/Q255
-- https://www.wikidata.org/wiki/Q12008
-- https://www.wikidata.org/wiki/Q11980
BEGIN;

-- The existing Sonolii composer uses a Wikidata alias as its display name.
UPDATE public.composers
SET wikidata_qid = 'Q255'
WHERE name = 'L. v. Beethoven'
  AND wikidata_qid IS NULL
  AND NOT EXISTS (SELECT 1 FROM public.composers WHERE wikidata_qid = 'Q255');

INSERT INTO public.composers (name, wikidata_qid)
VALUES ('L. v. Beethoven', 'Q255')
ON CONFLICT (wikidata_qid) DO NOTHING;

INSERT INTO public.composer_aliases (composer_id, language_code, name)
SELECT c.id, a.language_code, a.name
FROM public.composers c
CROSS JOIN (VALUES
  ('ja', 'ルートヴィヒ・ヴァン・ベートーヴェン'),
  ('ja', 'ベートーヴェン'),
  ('ja', 'ベートーベン'),
  ('en', 'Ludwig van Beethoven')
) AS a(language_code, name)
WHERE c.wikidata_qid = 'Q255'
ON CONFLICT DO NOTHING;

INSERT INTO public.pieces (composer_id, title, wikidata_qid)
SELECT c.id, w.title, w.qid
FROM public.composers c
CROSS JOIN (VALUES
  ('ピアノソナタ第14番', 'Q12008'),
  ('エリーゼのために', 'Q11980')
) AS w(title, qid)
WHERE c.wikidata_qid = 'Q255'
ON CONFLICT (wikidata_qid) DO NOTHING;

INSERT INTO public.piece_aliases (piece_id, language_code, title, kind)
SELECT p.id, a.language_code, a.title, a.kind
FROM public.pieces p
JOIN (VALUES
  ('Q12008', 'en', 'Piano Sonata No. 14', 'label'),
  ('Q12008', 'en', 'Piano Sonata No. 14 in C-sharp Minor, Op. 27, No. 2', 'alias'),
  ('Q12008', 'en', 'Moonlight Sonata', 'alias'),
  ('Q12008', 'ja', '月光', 'alias'),
  ('Q12008', 'ja', '月光ソナタ', 'alias'),
  ('Q12008', 'ja', '幻想曲風ソナタ', 'subtitle'),
  ('Q11980', 'en', 'Für Elise', 'label'),
  ('Q11980', 'en', 'Bagatelle No. 25', 'alias'),
  ('Q11980', 'en', 'Bagatelle in A Minor, WoO 59, "Für Elise"', 'alias')
) AS a(qid, language_code, title, kind) ON a.qid = p.wikidata_qid
ON CONFLICT DO NOTHING;

COMMIT;
