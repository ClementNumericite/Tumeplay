-- DDL of the legacy Strapi tables read by the extractor (pg_dump --schema-only, unqualified so it
-- loads into the current search_path).

CREATE TABLE box (
    id integer NOT NULL,
    title text,
    stock bigint,
    environnement integer,
    description text,
    available boolean,
    number integer,
    published_at timestamp with time zone,
    created_by integer,
    updated_by integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "box-dynamic" (
    id integer NOT NULL,
    title text,
    description text,
    published_at timestamp with time zone,
    created_by integer,
    updated_by integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "box-dynamic_components" (
    id integer NOT NULL,
    field text,
    "order" integer,
    component_type text,
    component_id integer,
    "box-dynamic_id" integer
);

CREATE SEQUENCE "box-dynamic_components_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE "box-dynamic_components_id_seq" OWNED BY "box-dynamic_components".id;

CREATE SEQUENCE "box-dynamic_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE "box-dynamic_id_seq" OWNED BY "box-dynamic".id;

CREATE TABLE box_components (
    id integer NOT NULL,
    field text,
    "order" integer,
    component_type text,
    component_id integer,
    box_id integer
);

CREATE SEQUENCE box_components_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE box_components_id_seq OWNED BY box_components.id;

CREATE SEQUENCE box_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE box_id_seq OWNED BY box.id;

CREATE TABLE components_stocks_box_produit_sur_mesures (
    id integer NOT NULL,
    stock bigint,
    produit integer
);

CREATE SEQUENCE components_stocks_box_produit_sur_mesures_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE components_stocks_box_produit_sur_mesures_id_seq OWNED BY components_stocks_box_produit_sur_mesures.id;

CREATE TABLE components_stocks_box_produits (
    id integer NOT NULL,
    quantity integer,
    produit integer
);

CREATE SEQUENCE components_stocks_box_produits_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE components_stocks_box_produits_id_seq OWNED BY components_stocks_box_produits.id;

CREATE TABLE contents (
    id integer NOT NULL,
    title text,
    text text,
    theme integer,
    published_at timestamp with time zone,
    created_by integer,
    updated_by integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    external_link text,
    title_mobile text,
    niveau integer,
    thematique_mobile integer,
    etiquette integer
);

CREATE SEQUENCE contents_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE contents_id_seq OWNED BY contents.id;

CREATE TABLE environnements (
    id integer NOT NULL,
    name text,
    slug text,
    created_by integer,
    updated_by integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE SEQUENCE environnements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE environnements_id_seq OWNED BY environnements.id;

CREATE TABLE produits (
    id integer NOT NULL,
    title text,
    description text,
    created_by integer,
    updated_by integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE SEQUENCE produits_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE produits_id_seq OWNED BY produits.id;

CREATE TABLE questions (
    id integer NOT NULL,
    text_question text,
    text_answer text,
    theme integer,
    published_at timestamp with time zone,
    created_by integer,
    updated_by integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    related_content integer,
    text_question_mobile text,
    kind text,
    save_response boolean
);

CREATE TABLE questions_components (
    id integer NOT NULL,
    field text,
    "order" integer,
    component_type text,
    component_id integer,
    question_id integer
);

CREATE SEQUENCE questions_components_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE questions_components_id_seq OWNED BY questions_components.id;

CREATE SEQUENCE questions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE questions_id_seq OWNED BY questions.id;

CREATE TABLE responses (
    id integer NOT NULL,
    "response_A" text,
    "response_B" text,
    "response_C" text,
    "response_A_neutral" boolean,
    "response_B_neutral" boolean,
    "response_C_neutral" boolean,
    right_answer text,
    "response_A_mobile" text,
    "response_B_mobile" text,
    "response_C_mobile" text,
    "response_D_mobile" text
);

CREATE SEQUENCE responses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE responses_id_seq OWNED BY responses.id;

CREATE TABLE settings (
    id integer NOT NULL,
    nb_points_wrong_answer integer,
    nb_points_neutral_answer integer,
    nb_points_right_answer integer,
    created_by integer,
    updated_by integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    prod_version_number_android text,
    prod_version_number_ios text,
    activate_mondial_relais boolean
);

CREATE SEQUENCE settings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE settings_id_seq OWNED BY settings.id;

CREATE TABLE themes (
    id integer NOT NULL,
    title text,
    environnement integer,
    display_quiz boolean,
    title_backoffice text,
    published_at timestamp with time zone,
    created_by integer,
    updated_by integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE SEQUENCE themes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE themes_id_seq OWNED BY themes.id;

CREATE TABLE upload_file (
    id integer NOT NULL,
    name text,
    "alternativeText" text,
    caption text,
    width integer,
    height integer,
    formats jsonb,
    hash text,
    ext text,
    mime text,
    size numeric(10,2) DEFAULT NULL::numeric,
    url text,
    "previewUrl" text,
    provider text,
    provider_metadata jsonb,
    created_by integer,
    updated_by integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE SEQUENCE upload_file_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE upload_file_id_seq OWNED BY upload_file.id;

CREATE TABLE upload_file_morph (
    id integer NOT NULL,
    upload_file_id integer,
    related_id integer,
    related_type text,
    field text,
    "order" integer
);

CREATE SEQUENCE upload_file_morph_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE upload_file_morph_id_seq OWNED BY upload_file_morph.id;

ALTER TABLE ONLY box ALTER COLUMN id SET DEFAULT nextval('box_id_seq'::regclass);

ALTER TABLE ONLY "box-dynamic" ALTER COLUMN id SET DEFAULT nextval('"box-dynamic_id_seq"'::regclass);

ALTER TABLE ONLY "box-dynamic_components" ALTER COLUMN id SET DEFAULT nextval('"box-dynamic_components_id_seq"'::regclass);

ALTER TABLE ONLY box_components ALTER COLUMN id SET DEFAULT nextval('box_components_id_seq'::regclass);

ALTER TABLE ONLY components_stocks_box_produit_sur_mesures ALTER COLUMN id SET DEFAULT nextval('components_stocks_box_produit_sur_mesures_id_seq'::regclass);

ALTER TABLE ONLY components_stocks_box_produits ALTER COLUMN id SET DEFAULT nextval('components_stocks_box_produits_id_seq'::regclass);

ALTER TABLE ONLY contents ALTER COLUMN id SET DEFAULT nextval('contents_id_seq'::regclass);

ALTER TABLE ONLY environnements ALTER COLUMN id SET DEFAULT nextval('environnements_id_seq'::regclass);

ALTER TABLE ONLY produits ALTER COLUMN id SET DEFAULT nextval('produits_id_seq'::regclass);

ALTER TABLE ONLY questions ALTER COLUMN id SET DEFAULT nextval('questions_id_seq'::regclass);

ALTER TABLE ONLY questions_components ALTER COLUMN id SET DEFAULT nextval('questions_components_id_seq'::regclass);

ALTER TABLE ONLY responses ALTER COLUMN id SET DEFAULT nextval('responses_id_seq'::regclass);

ALTER TABLE ONLY settings ALTER COLUMN id SET DEFAULT nextval('settings_id_seq'::regclass);

ALTER TABLE ONLY themes ALTER COLUMN id SET DEFAULT nextval('themes_id_seq'::regclass);

ALTER TABLE ONLY upload_file ALTER COLUMN id SET DEFAULT nextval('upload_file_id_seq'::regclass);

ALTER TABLE ONLY upload_file_morph ALTER COLUMN id SET DEFAULT nextval('upload_file_morph_id_seq'::regclass);

ALTER TABLE ONLY "box-dynamic_components"
    ADD CONSTRAINT "box-dynamic_components_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY "box-dynamic"
    ADD CONSTRAINT "box-dynamic_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY box_components
    ADD CONSTRAINT box_components_pkey PRIMARY KEY (id);

ALTER TABLE ONLY box
    ADD CONSTRAINT box_number_unique UNIQUE (number);

ALTER TABLE ONLY box
    ADD CONSTRAINT box_pkey PRIMARY KEY (id);

ALTER TABLE ONLY components_stocks_box_produit_sur_mesures
    ADD CONSTRAINT components_stocks_box_produit_sur_mesures_pkey PRIMARY KEY (id);

ALTER TABLE ONLY components_stocks_box_produits
    ADD CONSTRAINT components_stocks_box_produits_pkey PRIMARY KEY (id);

ALTER TABLE ONLY contents
    ADD CONSTRAINT contents_pkey PRIMARY KEY (id);

ALTER TABLE ONLY environnements
    ADD CONSTRAINT environnements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY produits
    ADD CONSTRAINT produits_pkey PRIMARY KEY (id);

ALTER TABLE ONLY questions_components
    ADD CONSTRAINT questions_components_pkey PRIMARY KEY (id);

ALTER TABLE ONLY questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY responses
    ADD CONSTRAINT responses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY settings
    ADD CONSTRAINT settings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY themes
    ADD CONSTRAINT themes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY upload_file_morph
    ADD CONSTRAINT upload_file_morph_pkey PRIMARY KEY (id);

ALTER TABLE ONLY upload_file
    ADD CONSTRAINT upload_file_pkey PRIMARY KEY (id);

ALTER TABLE ONLY "box-dynamic_components"
    ADD CONSTRAINT "box-dynamic_id_fk" FOREIGN KEY ("box-dynamic_id") REFERENCES "box-dynamic"(id) ON DELETE CASCADE;

ALTER TABLE ONLY box_components
    ADD CONSTRAINT box_id_fk FOREIGN KEY (box_id) REFERENCES box(id) ON DELETE CASCADE;

ALTER TABLE ONLY questions_components
    ADD CONSTRAINT question_id_fk FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE;
