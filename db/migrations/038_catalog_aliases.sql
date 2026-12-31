BEGIN;

ALTER TABLE public.composers
  ADD COLUMN wikidata_qid text UNIQUE
    CHECK (wikidata_qid ~ '^Q[1-9][0-9]*$');

ALTER TABLE public.pieces
  ADD COLUMN wikidata_qid text UNIQUE
    CHECK (wikidata_qid ~ '^Q[1-9][0-9]*$');

CREATE TABLE public.composer_aliases (
  composer_id uuid NOT NULL REFERENCES public.composers(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL CHECK (name = btrim(name) AND name <> ''),
  language_code text NOT NULL,
  PRIMARY KEY (composer_id, language_code, name)
);

CREATE TABLE public.piece_aliases (
  piece_id uuid NOT NULL REFERENCES public.pieces(id) ON DELETE CASCADE,
  title varchar(240) NOT NULL CHECK (title = btrim(title) AND title <> ''),
  language_code text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('label', 'alias', 'subtitle')),
  PRIMARY KEY (piece_id, language_code, title)
);

COMMIT;
