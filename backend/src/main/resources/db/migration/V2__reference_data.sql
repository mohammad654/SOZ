-- Reference data: genres and shipping rates. Every amount is marked to_confirm until the
-- client gives the real rates (§17). Legal pages come with their text in V3.

INSERT INTO genres (slug, name, sort_order) VALUES
('roman',        '{"nl":"Roman","ku":"Roman","ar":"رواية","en":"Novel"}',                                  10),
('poezie',       '{"nl":"Poëzie","ku":"Helbest","ar":"شعر","en":"Poetry"}',                                20),
('kortverhaal',  '{"nl":"Kort verhaal","ku":"Çîrok","ar":"قصة قصيرة","en":"Short story"}',                 30),
('non-fictie',   '{"nl":"Non-fictie","ku":"Ne-çîrok","ar":"غير روائي","en":"Non-fiction"}',                40),
('biografie',    '{"nl":"Biografie","ku":"Jînenîgarî","ar":"سيرة ذاتية","en":"Biography"}',                50),
('geschiedenis', '{"nl":"Geschiedenis","ku":"Dîrok","ar":"تاريخ","en":"History"}',                         60),
('kinderboek',   '{"nl":"Kinderboek","ku":"Pirtûka zarokan","ar":"كتاب أطفال","en":"Children''s book"}',   70),
('essay',        '{"nl":"Essay","ku":"Gotar","ar":"مقالة","en":"Essay"}',                                  80),
('maatschappij', '{"nl":"Maatschappij","ku":"Civak","ar":"مجتمع","en":"Society"}',                         90),
('taal',         '{"nl":"Taal en onderwijs","ku":"Ziman û perwerde","ar":"اللغة والتعليم","en":"Language and education"}', 100);

-- Shipping per zone and weight. [TO CONFIRM] - these are placeholders until the client
-- confirms the real rates, the free-shipping limit and the delivery times.
INSERT INTO shipping_rates (zone, countries, max_weight_grams, amount, delivery_days, to_confirm, sort_order) VALUES
('NL',     '{NL}',                                                        2000,  4.95, '1-2', true, 10),
('NL',     '{NL}',                                                       10000,  7.95, '1-2', true, 11),
('NL',     '{NL}',                                                       30000, 12.95, '1-3', true, 12),
('BE_DE',  '{BE,DE}',                                                     2000,  8.95, '2-4', true, 20),
('BE_DE',  '{BE,DE}',                                                    10000, 13.95, '2-4', true, 21),
('BE_DE',  '{BE,DE}',                                                    30000, 21.95, '3-5', true, 22),
('EU',     '{AT,BG,CY,CZ,DK,EE,ES,FI,FR,GR,HR,HU,IE,IT,LT,LU,LV,MT,PL,PT,RO,SE,SI,SK}',
                                                                          2000, 12.95, '3-7', true, 30),
('EU',     '{AT,BG,CY,CZ,DK,EE,ES,FI,FR,GR,HR,HU,IE,IT,LT,LU,LV,MT,PL,PT,RO,SE,SI,SK}',
                                                                         10000, 19.95, '3-7', true, 31),
('EU',     '{AT,BG,CY,CZ,DK,EE,ES,FI,FR,GR,HR,HU,IE,IT,LT,LU,LV,MT,PL,PT,RO,SE,SI,SK}',
                                                                         30000, 29.95, '4-9', true, 32),
('WORLD',  '{}',                                                          2000, 24.95, '7-21', true, 40),
('WORLD',  '{}',                                                         10000, 39.95, '7-21', true, 41),
('WORLD',  '{}',                                                         30000, 59.95, '10-25', true, 42);
