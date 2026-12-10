-- Скрипт виконується лише один раз - під час першого створення порожнього тому з даними.
CREATE TABLE items (
    id          INTEGER      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    description TEXT         NOT NULL DEFAULT '',
    photo_file  VARCHAR(64),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),

    CONSTRAINT items_name_not_blank CHECK (char_length(btrim(name)) > 0),
    CONSTRAINT items_description_length CHECK (char_length(description) <= 2000)
);
