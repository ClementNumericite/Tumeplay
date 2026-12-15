-- Invented rows only: no row comes from the production backup.

INSERT INTO environnements (id, name, slug) VALUES
  (1, 'Métropole', 'metropole'),
  (2, 'Guyane', 'guyane'),
  (4, 'Aime', 'aime');

INSERT INTO settings (id, nb_points_wrong_answer, nb_points_neutral_answer, nb_points_right_answer) VALUES
  (1, 25, 30, 100);

INSERT INTO themes (id, title, environnement, display_quiz, title_backoffice, published_at) VALUES
  (10, 'Découvre ton corps', 2, true, 'DTC Guyane', now()),
  (11, 'Les premières fois', 2, true, NULL, now()),
  (12, 'Explore ta sexualité', 2, true, NULL, now()),
  (13, 'SOS à qui t''adresser', 2, false, NULL, now()),
  (14, 'Tous différents ', 2, true, NULL, NULL),
  (15, 'Découvre ton corps', 1, true, NULL, now()),
  (16, 'Quiz atelier', 4, true, NULL, now());

INSERT INTO contents (id, title, text, theme, published_at, external_link) VALUES
  (100, '  Le  clitoris ', E'**Le clitoris** sert au plaisir.\r\n\r\nVoir [ce site](https://exemple.org/clito).', 10, now(), 'https://exemple.org/clitoris'),
  (101, 'Les règles', E'<p>Les règles :</p><ul><li>durent 3 à 7 jours</li><li>c&#39;est normal</li></ul>', 10, now(), 'www.exemple.org'),
  (102, 'Brouillon', 'Pas publié', 10, NULL, NULL),
  (103, 'Vide', '<p> </p>', 11, now(), NULL),
  (104, 'Écoute', E'Écris à ecoute@exemple.org\nou appelle le 06 94 00 00 00.', 12, now(), ''),
  (105, 'Numéros utiles', E'# Urgences\n> Appelle le 15', 13, now(), NULL),
  (106, 'Thème brouillon', 'Texte', 14, now(), NULL),
  (107, 'Un vagin mesure combien ?', 'Copie métropole', 15, now(), NULL),
  (108, 'Un vagin, mesure combien ?', 'Entre 8 et 12 cm.', 10, now(), NULL),
  (109, 'Autre zone', 'Texte', 16, now(), NULL),
  (110, 'Texte très long', repeat('Un texte très long. ', 3000) || E'\n\n\n\n<p>Fin.</p>', 11, now(), NULL);

INSERT INTO questions (id, text_question, text_answer, theme, published_at, related_content, kind) VALUES
  (200, 'Le clitoris sert-il au plaisir ?', 'Oui, c''est son rôle.', 10, now(), 100, NULL),
  (201, 'Les règles durent un mois.', 'Non, 3 à 7 jours.', 10, now(), 102, 'QCM'),
  (202, 'Combien de temps dure un rapport ?', '<b>Ça dépend</b>.', 11, now(), NULL, NULL),
  (203, 'Question sans bonne réponse', 'Explication', 11, now(), NULL, NULL),
  (204, 'Quelle est la taille d''un vagin ?', '', 12, now(), 107, NULL),
  (205, 'Brouillon ?', 'Explication', 10, NULL, NULL, NULL),
  (206, 'Autre zone ?', 'Explication', 15, now(), NULL, NULL),
  (207, 'Sans réponses', 'Explication', 12, now(), NULL, NULL),
  (208, 'On peut changer d''avis ?', 'Oui, à tout moment.', 12, now(), NULL, 'Trou'),
  (209, 'Deux composants ?', 'Un seul est utilisable.', 11, now(), 9999, NULL);

INSERT INTO responses (id, "response_A", "response_B", "response_C", "response_A_neutral", "response_B_neutral", "response_C_neutral", right_answer) VALUES
  (500, 'Oui', 'Non', 'Je ne sais pas', false, false, true, 'A'),
  (501, 'Vrai', 'Faux', 'Je ne sais pas', false, false, true, 'B'),
  (502, '5 minutes', '15 minutes', 'Ça dépend', true, false, false, 'C'),
  (503, 'Oui', 'Non', 'Je ne sais pas', false, false, true, NULL),
  (504, '4-7 cm', '8-12 cm', '', false, false, false, 'B'),
  (505, 'Oui', 'Non', 'Je ne sais pas', false, false, true, 'A'),
  (506, 'Oui', 'Non', 'Je ne sais pas', false, false, true, 'A'),
  (508, ' non ', 'OUI', NULL, false, false, NULL, 'A'),
  (509, 'Oui', 'Non', NULL, NULL, NULL, NULL, NULL),
  (510, ' Oui ', 'non  ', '', false, false, false, 'b ');

INSERT INTO questions_components (id, field, "order", component_type, component_id, question_id) VALUES
  (600, 'responses', 1, 'responses', 500, 200),
  (601, 'responses', 1, 'responses', 501, 201),
  (602, 'responses', 1, 'responses', 502, 202),
  (603, 'responses', 1, 'responses', 503, 203),
  (604, 'responses', 1, 'responses', 504, 204),
  (605, 'responses', 1, 'responses', 505, 205),
  (606, 'responses', 1, 'responses', 506, 206),
  (608, 'responses', 1, 'responses', 508, 208),
  (609, 'responses', 2, 'responses', 500, 200),
  (610, 'responses', 1, 'responses', 509, 209),
  (611, 'responses', 2, 'responses', 510, 209);

INSERT INTO produits (id, title, description) VALUES
  (300, 'Préservatifs', 'Taille standard'),
  (301, 'Livret (français)', NULL),
  (302, 'Livret (nenge)', ''),
  (303, 'Lubrifiant', NULL),
  (304, 'Test de grossesse', NULL),
  (305, 'Produit de la box brouillon', NULL),
  (306, 'Produit d''une autre zone', NULL);

INSERT INTO box (id, title, stock, environnement, description, available, number, published_at) VALUES
  (40, 'La box : Découvre ton corps (version française)', 10, 2, 'Pour toi !', true, 2, now()),
  (41, 'La box : Découvre ton corps (version nenge)', 10, 2, 'Pour toi, en nenge !', true, 3, now()),
  (42, 'La box : Les premières fois (version française)', 10, 2, 'Brouillon', true, 4, NULL),
  (43, 'Découvre ton corps', 10, 1, 'Autre zone', true, 6, now()),
  (44, 'La box : Explore ta sexualité (version française)', 0, 2, 'Indisponible', false, 5, now()),
  (45, 'Box mystère', 3, 2, NULL, true, 1, now());

INSERT INTO components_stocks_box_produits (id, quantity, produit) VALUES
  (700, 3, 300), (701, 1, 301), (702, 1, 304),
  (710, 3, 300), (711, 1, 302), (712, 2, 304),
  (720, 1, 300),
  (730, 1, 306),
  (740, 1, 300),
  (750, 1, 300);

INSERT INTO box_components (id, field, "order", component_type, component_id, box_id) VALUES
  (800, 'products', 1, 'components_stocks_box_produits', 700, 40),
  (801, 'products', 2, 'components_stocks_box_produits', 701, 40),
  (802, 'products', 3, 'components_stocks_box_produits', 702, 40),
  (803, 'products', 4, 'components_stocks_box_produits', 700, 40),
  (810, 'products', 1, 'components_stocks_box_produits', 710, 41),
  (811, 'products', 2, 'components_stocks_box_produits', 711, 41),
  (812, 'products', 3, 'components_stocks_box_produits', 712, 41),
  (820, 'products', 1, 'components_stocks_box_produits', 720, 42),
  (830, 'products', 1, 'components_stocks_box_produits', 730, 43),
  (840, 'products', 1, 'components_stocks_box_produits', 740, 44),
  (850, 'products', 1, 'components_stocks_box_produits', 750, 45);

INSERT INTO "box-dynamic" (id, title, description, published_at) VALUES
  (5, 'Box sur mesure', 'Compose ta box avec 4 articles.', now()),
  (6, 'Box sur mesure (brouillon)', NULL, NULL);

INSERT INTO components_stocks_box_produit_sur_mesures (id, stock, produit) VALUES
  (900, 10, 303), (901, -1, 304), (902, 5, 305);

INSERT INTO "box-dynamic_components" (id, field, "order", component_type, component_id, "box-dynamic_id") VALUES
  (950, 'produits', 1, 'components_stocks_box_produit_sur_mesures', 900, 5),
  (951, 'produits', 2, 'components_stocks_box_produit_sur_mesures', 901, 5),
  (952, 'produits', 1, 'components_stocks_box_produit_sur_mesures', 902, 6);

INSERT INTO upload_file (id, name, "alternativeText", width, height, ext, mime, size, url, provider) VALUES
  (1000, 'theme.png', 'Un corps', 800, 600, '.png', 'image/png', 12.5, '/uploads/theme_abc.png', 'local'),
  (1001, 'theme.MP3', '', NULL, NULL, '.MP3', 'audio/mpeg"', 40.1, '/uploads/theme_abc.MP3', 'local'),
  (1002, 'clito.jpg', NULL, 1500, 1000, '.jpg', 'image/jpeg', 80, '/uploads/clito_abc.jpg', 'local'),
  (1003, 'clito-2.jpg', NULL, 10, 10, '.jpg', 'image/jpeg', 1, '/uploads/clito_def.jpg', 'local'),
  (1004, 'q.m4a', NULL, NULL, NULL, '.m4a', 'audio/x-m4a', 3, '/uploads/q_abc.m4a', 'local'),
  (1005, 'r.m4a', NULL, NULL, NULL, '.m4a', 'audio/x-m4a', 3, '/uploads/r_abc.m4a', 'local'),
  (1006, 'box.png', NULL, 300, 300, '.png', 'image/png', 9, '/uploads/box_abc.png', 'local'),
  (1007, 'sur-mesure.png', NULL, 300, 300, '.png', 'image/png', 9, '/uploads/sm_abc.png', 'local'),
  (1008, 'preservatifs.png', NULL, 100, 100, '.png', 'image/png', 4, '/uploads/pres_abc.png', 'local'),
  (1009, 'autre.png', NULL, 100, 100, '.png', 'image/png', 4, '/uploads/autre_abc.png', 'local');

INSERT INTO upload_file_morph (id, upload_file_id, related_id, related_type, field, "order") VALUES
  (1100, 1000, 10, 'themes', 'image', 1),
  (1101, 1001, 10, 'themes', 'sound', 1),
  (1102, 1003, 100, 'contents', 'image', 2),
  (1103, 1002, 100, 'contents', 'image', 1),
  (1104, 1004, 200, 'questions', 'sound_question', 1),
  (1105, 1005, 200, 'questions', 'sound_answer', 1),
  (1106, 1006, 41, 'box', 'image', 1),
  (1107, 1007, 5, 'box-dynamic', 'image', 1),
  (1108, 1008, 300, 'produits', 'image', 1),
  (1109, 1009, 109, 'contents', 'image', 1);
