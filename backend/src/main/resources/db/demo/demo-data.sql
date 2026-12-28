-- Demo data (D-14). Loaded only when SOZ_DEMO_DATA=true, never in production.
-- Every name, book and amount here is invented. The DemoDataLoader runs this file once,
-- then sets the demo passwords with the real password encoder.
-- The figures of book 1 are exactly the worked example of §9:
--   100 copies at EUR 21.80 incl. 9% VAT -> net sales EUR 2,000.00, costs EUR 1,200.00,
--   50% of profit with an advance of EUR 100.00 -> earned 400.00, owed 300.00, Soz keeps 400.00.

-- ---- users -------------------------------------------------------------
INSERT INTO users (id, email, password_hash, role, enabled, email_verified_at, locale,
                   first_name, last_name, phone, address_line1, postal_code, city, country,
                   marketing_consent_at, marketing_consent_text)
OVERRIDING SYSTEM VALUE VALUES
(1, 'eigenaar@demo.sozpublishing.nl',  'x', 'OWNER',  true, now(), 'nl', 'Demo', 'Eigenaar', '+31 6 18255346', 'Demostraat 1', '1011 AA', 'Amsterdam', 'NL', NULL, NULL),
(2, 'redactie@demo.sozpublishing.nl',  'x', 'STAFF',  true, now(), 'nl', 'Demo', 'Redactie', NULL, NULL, NULL, NULL, 'NL', NULL, NULL),
(3, 'schrijver@demo.sozpublishing.nl', 'x', 'WRITER', true, now(), 'ku', 'Rojîn', 'Elend', NULL, NULL, NULL, NULL, 'NL', NULL, NULL),
(4, 'lezer@demo.sozpublishing.nl',     'x', 'READER', true, now(), 'nl', 'Demo', 'Lezer', '+31 6 00000000', 'Leesweg 12', '3511 AB', 'Utrecht', 'NL', now(), 'demo-consent-v1');

-- ---- authors -----------------------------------------------------------
INSERT INTO authors (id, slug, name, user_id, bio, languages, country, published, sort_name)
OVERRIDING SYSTEM VALUE VALUES
(1, 'rojin-elend', 'Rojîn Elend', 3,
 '{"nl":"Rojîn Elend is een verzonnen auteur voor de demonstratie van deze website. Zij schrijft in het Koerdisch over ballingschap, taal en terugkeer.","ku":"Rojîn Elend nivîskareke xeyalî ye ji bo nîşandana vê malperê. Ew bi kurdî li ser sirgûn, ziman û vegerê dinivîse.","ar":"روژين إلند كاتبة متخيَّلة من أجل عرض هذا الموقع. تكتب بالكردية عن المنفى واللغة والعودة.","en":"Rojîn Elend is an invented author used to demonstrate this website. She writes in Kurdish about exile, language and return."}',
 '{ku,nl}', 'NL', true, 'Elend, Rojîn'),
(2, 'nudem-berwari', 'Nûdem Berwarî', NULL,
 '{"nl":"Nûdem Berwarî is een verzonnen auteur voor demonstratiedoeleinden. Hij schrijft korte verhalen en essays.","ku":"Nûdem Berwarî nivîskarekî xeyalî ye ji bo nîşandanê. Ew çîrokên kurt û gotaran dinivîse.","ar":"نودم بروارى كاتب متخيَّل لأغراض العرض. يكتب القصص القصيرة والمقالات.","en":"Nûdem Berwarî is an invented author for demonstration. He writes short stories and essays."}',
 '{ku}', 'DE', true, 'Berwarî, Nûdem'),
(3, 'lamia-al-qamar', 'لمياء القمر', NULL,
 '{"nl":"Lamia al-Qamar is een verzonnen auteur voor demonstratiedoeleinden. Zij schrijft in het Arabisch over de stad en het geheugen.","ku":"Lamia al-Qamar nivîskareke xeyalî ye ji bo nîşandanê. Ew bi erebî li ser bajar û bîranînê dinivîse.","ar":"لمياء القمر كاتبة متخيَّلة لأغراض العرض. تكتب بالعربية عن المدينة والذاكرة.","en":"Lamia al-Qamar is an invented author for demonstration. She writes in Arabic about the city and memory."}',
 '{ar,en}', 'NL', true, 'Qamar, Lamia al-'),
(4, 'jasper-van-de-meeren', 'Jasper van de Meeren', NULL,
 '{"nl":"Jasper van de Meeren is een verzonnen auteur voor demonstratiedoeleinden. Hij schrijft Nederlandstalige romans.","ku":"Jasper van de Meeren nivîskarekî xeyalî ye ji bo nîşandanê. Ew bi hollandî roman dinivîse.","ar":"ياسبر فان دي ميرن كاتب متخيَّل لأغراض العرض. يكتب الروايات بالهولندية.","en":"Jasper van de Meeren is an invented author for demonstration. He writes novels in Dutch."}',
 '{nl}', 'NL', true, 'Meeren, Jasper van de'),
(5, 'hannah-oakfield', 'Hannah Oakfield', NULL,
 '{"nl":"Hannah Oakfield is een verzonnen auteur voor demonstratiedoeleinden. Zij schrijft in het Engels over vertalen.","ku":"Hannah Oakfield nivîskareke xeyalî ye ji bo nîşandanê. Ew bi îngilîzî li ser wergerê dinivîse.","ar":"هانا أوكفيلد كاتبة متخيَّلة لأغراض العرض. تكتب بالإنجليزية عن الترجمة.","en":"Hannah Oakfield is an invented author for demonstration. She writes in English about translation."}',
 '{en}', 'IE', true, 'Oakfield, Hannah');

-- ---- books -------------------------------------------------------------
INSERT INTO books (id, slug, language, title, subtitle, summary_short, summary_long, pages, format,
                   binding, isbn, published_on, price, vat_rate, fixed_price, stock, weight_grams,
                   status, featured, search_text)
OVERRIDING SYSTEM VALUE VALUES
(1, 'deriye-bedengiye', 'ku',
 '{"ku":"Deriyê Bêdengiyê","nl":"De deur van de stilte","ar":"باب الصمت","en":"The Door of Silence"}',
 '{"ku":"Roman","nl":"Roman","ar":"رواية","en":"A novel"}',
 '{"ku":"Çîroka jineke ku piştî bîst salan vedigere gundê xwe.","nl":"Het verhaal van een vrouw die na twintig jaar terugkeert naar haar dorp.","ar":"حكاية امرأة تعود إلى قريتها بعد عشرين عامًا.","en":"The story of a woman who returns to her village after twenty years."}',
 '{"ku":"Ev pirtûk naveroka nimûneyê ye. Deriyê Bêdengiyê çîroka Zîlanê dibêje, ku piştî bîst salan ji sirgûnê vedigere gundê xwe û hewl dide zimanê dayika xwe ji nû ve bibîne.","nl":"Dit is demonstratie-inhoud. De deur van de stilte vertelt het verhaal van Zîlan, die na twintig jaar ballingschap terugkeert naar haar dorp en probeert de taal van haar moeder terug te vinden.","ar":"هذا محتوى تجريبي. يروي باب الصمت قصة زيلان التي تعود إلى قريتها بعد عشرين عامًا في المنفى وتحاول استعادة لغة أمها.","en":"This is demonstration content. The Door of Silence tells of Zîlan, who returns to her village after twenty years in exile and tries to find her mother tongue again."}',
 248, '13,5 x 21 cm', 'PAPERBACK', '9789083000015', DATE '2026-03-01', 21.80, 9.00, false, 40, 380, 'PUBLISHED', true,
 'deriye bedengiye de deur van de stilte باب الصمت the door of silence rojin elend 9789083000015'),
(2, 'ciyaye-biranjnan', 'ku',
 '{"ku":"Çiyayê Bîranînan","nl":"De berg van herinneringen","ar":"جبل الذكريات","en":"The Mountain of Memories"}',
 '{}',
 '{"ku":"Çîrokên kurt ji çiyayan.","nl":"Korte verhalen uit de bergen.","ar":"قصص قصيرة من الجبال.","en":"Short stories from the mountains."}',
 '{"ku":"Naveroka nimûneyê. Dozdeh çîrokên kurt li ser jiyana li çiyan, hevaltî û windabûnê.","nl":"Demonstratie-inhoud. Twaalf korte verhalen over het leven in de bergen, vriendschap en verlies.","ar":"محتوى تجريبي. اثنتا عشرة قصة قصيرة عن الحياة في الجبال والصداقة والفقد.","en":"Demonstration content. Twelve short stories about life in the mountains, friendship and loss."}',
 176, '12,5 x 20 cm', 'PAPERBACK', '9789083000022', DATE '2026-05-15', 18.50, 9.00, false, 32, 300, 'PUBLISHED', false,
 'ciyaye biraninan de berg van herinneringen جبل الذكريات the mountain of memories nudem berwari 9789083000022'),
(3, 'medinat-al-nur', 'ar',
 '{"ar":"مدينة الضوء","nl":"De stad van het licht","ku":"Bajarê Ronahiyê","en":"City of Light"}',
 '{}',
 '{"ar":"رواية عن مدينة تتغير بين جيلين.","nl":"Een roman over een stad die tussen twee generaties verandert.","ku":"Romanek li ser bajarekî ku di navbera du nifşan de diguhere.","en":"A novel about a city changing between two generations."}',
 '{"ar":"محتوى تجريبي. تتبع الرواية عائلة واحدة عبر ثلاثين عامًا من حياة المدينة، وتسأل ما الذي يبقى من المكان حين يرحل أهله.","nl":"Demonstratie-inhoud. De roman volgt één familie door dertig jaar stadsleven en vraagt wat er van een plaats overblijft als de mensen vertrekken.","ku":"Naveroka nimûneyê. Roman malbatekê di nav sî salan de dişopîne.","en":"Demonstration content. The novel follows one family through thirty years of city life."}',
 312, '14 x 21,5 cm', 'HARDCOVER', '9789083000039', DATE '2026-02-10', 22.50, 9.00, false, 27, 520, 'PUBLISHED', true,
 'medinat al nur مدينة الضوء de stad van het licht city of light lamia al qamar 9789083000039'),
(4, 'zilal-al-nahr', 'ar',
 '{"ar":"ظلال النهر","nl":"Schaduwen van de rivier","ku":"Siyên Çem","en":"Shadows of the River"}',
 '{}',
 '{"ar":"قصائد عن النهر والمنفى.","nl":"Gedichten over de rivier en de ballingschap.","ku":"Helbest li ser çem û sirgûnê.","en":"Poems about the river and exile."}',
 '{"ar":"محتوى تجريبي. مجموعة شعرية تصدر قريبًا.","nl":"Demonstratie-inhoud. Een dichtbundel die binnenkort verschijnt.","ku":"Naveroka nimûneyê. Berhevokeke helbestan ku di demek nêz de derdikeve.","en":"Demonstration content. A collection of poems, coming soon."}',
 96, '12 x 19 cm', 'PAPERBACK', '9789083000046', DATE '2027-03-01', 19.95, 9.00, false, 0, 200, 'COMING_SOON', false,
 'zilal al nahr ظلال النهر schaduwen van de rivier shadows of the river lamia al qamar 9789083000046'),
(5, 'de-stilte-van-de-rivier', 'nl',
 '{"nl":"De stilte van de rivier","ku":"Bêdengiya Çem","ar":"صمت النهر","en":"The Silence of the River"}',
 '{"nl":"Roman"}',
 '{"nl":"Een roman over een Nederlandse stad aan het water en de mensen die er aankomen.","ku":"Romanek li ser bajarekî hollandî li ber avê.","ar":"رواية عن مدينة هولندية على الماء.","en":"A novel about a Dutch city on the water."}',
 '{"nl":"Demonstratie-inhoud. Twee buren, een rivier en een zomer waarin alles verschuift. Een roman over aankomen in een stad die niet op je zat te wachten.","ku":"Naveroka nimûneyê. Du cîran, çemek û havînek ku tê de her tişt diguhere.","ar":"محتوى تجريبي. جاران ونهر وصيف يتغير فيه كل شيء.","en":"Demonstration content. Two neighbours, a river and a summer in which everything shifts."}',
 288, '13,5 x 21 cm', 'PAPERBACK', '9789083000053', DATE '2026-04-18', 24.50, 9.00, true, 24, 420, 'PUBLISHED', true,
 'de stilte van de rivier bedengiya cem صمت النهر the silence of the river jasper van de meeren 9789083000053'),
(6, 'woorden-zonder-grenzen', 'nl',
 '{"nl":"Woorden zonder grenzen","ku":"Peyvên Bê Sînor","ar":"كلمات بلا حدود","en":"Words Without Borders"}',
 '{"nl":"Essays over vertalen"}',
 '{"nl":"Essays over vertalen tussen het Koerdisch, het Arabisch en het Nederlands.","ku":"Gotar li ser wergerê di navbera kurdî, erebî û hollandî de.","ar":"مقالات عن الترجمة بين الكردية والعربية والهولندية.","en":"Essays on translating between Kurdish, Arabic and Dutch."}',
 '{"nl":"Demonstratie-inhoud. Veertien essays over wat er gebeurt met een zin die van taal verandert, en over de uitgever als tussenpersoon.","ku":"Naveroka nimûneyê. Çardeh gotar li ser wergerê.","ar":"محتوى تجريبي. أربع عشرة مقالة عن الترجمة.","en":"Demonstration content. Fourteen essays on translation."}',
 204, '13,5 x 21 cm', 'PAPERBACK', '9789083000060', DATE '2026-09-05', 19.90, 9.00, true, 30, 340, 'PUBLISHED', false,
 'woorden zonder grenzen peyven be sinor كلمات بلا حدود words without borders jasper van de meeren 9789083000060'),
(7, 'letters-across-borders', 'en',
 '{"en":"Letters Across Borders","nl":"Brieven over grenzen","ku":"Nameyên Derbasî Sînoran","ar":"رسائل عبر الحدود"}',
 '{}',
 '{"en":"A correspondence between two translators, in letters.","nl":"Een briefwisseling tussen twee vertalers.","ku":"Nameyên di navbera du wergêran de.","ar":"مراسلات بين مترجمين."}',
 '{"en":"Demonstration content. Three years of letters between a Kurdish and a Dutch translator, about the words neither language has.","nl":"Demonstratie-inhoud. Drie jaar brieven tussen een Koerdische en een Nederlandse vertaler.","ku":"Naveroka nimûneyê. Sê salan name di navbera du wergêran de.","ar":"محتوى تجريبي. ثلاث سنوات من الرسائل بين مترجمَين."}',
 232, '13,5 x 21 cm', 'PAPERBACK', '9789083000077', DATE '2026-06-20', 23.00, 9.00, false, 16, 360, 'PUBLISHED', false,
 'letters across borders brieven over grenzen رسائل عبر الحدود hannah oakfield 9789083000077'),
(8, 'the-quiet-press', 'en',
 '{"en":"The Quiet Press","nl":"De stille uitgeverij","ku":"Weşana Bêdeng","ar":"دار النشر الهادئة"}',
 '{}',
 '{"en":"How a small publisher works, from manuscript to book fair.","nl":"Hoe een kleine uitgeverij werkt, van manuscript tot boekenbeurs.","ku":"Weşanxaneyek piçûk çawa dixebite.","ar":"كيف تعمل دار نشر صغيرة."}',
 '{"en":"Demonstration content. A short guide to independent publishing. This title is sold out in the demo data.","nl":"Demonstratie-inhoud. Een korte gids voor onafhankelijk uitgeven. Deze titel is uitverkocht in de demodata.","ku":"Naveroka nimûneyê. Rêbereke kurt.","ar":"محتوى تجريبي. دليل قصير للنشر المستقل."}',
 128, '12,5 x 20 cm', 'PAPERBACK', '9789083000084', DATE '2026-01-25', 17.50, 9.00, false, 0, 240, 'PUBLISHED', false,
 'the quiet press de stille uitgeverij دار النشر الهادئة hannah oakfield 9789083000084');

INSERT INTO book_authors (book_id, author_id, role, sort_order) VALUES
(1, 1, 'AUTHOR', 0), (2, 2, 'AUTHOR', 0), (3, 3, 'AUTHOR', 0), (4, 3, 'AUTHOR', 0),
(5, 4, 'AUTHOR', 0), (6, 4, 'AUTHOR', 0), (6, 5, 'TRANSLATOR', 1), (7, 5, 'AUTHOR', 0), (8, 5, 'AUTHOR', 0);

INSERT INTO book_genres (book_id, genre_id)
SELECT v.book, g.id
FROM (VALUES (1, 'roman'), (2, 'kortverhaal'), (3, 'roman'), (4, 'poezie'),
             (5, 'roman'), (6, 'essay'), (7, 'non-fictie'), (8, 'non-fictie')) AS v(book, genre)
JOIN genres g ON g.slug = v.genre;

-- ---- stock movements (stock always equals the sum of its movements) ----
INSERT INTO stock_movements (book_id, quantity, reason, note, created_by, created_at) VALUES
(1, 140, 'INITIAL', 'Demo: eerste oplage', 1, now() - interval '300 days'),
(1, -100, 'SALE', 'Demo: verkocht in 2026', 1, now() - interval '30 days'),
(2, 50, 'INITIAL', 'Demo: eerste oplage', 1, now() - interval '220 days'),
(2, -18, 'SALE', 'Demo: verkocht in 2026', 1, now() - interval '80 days'),
(3, 27, 'INITIAL', 'Demo: eerste oplage', 1, now() - interval '310 days'),
(5, 25, 'INITIAL', 'Demo: eerste oplage', 1, now() - interval '250 days'),
(5, -1, 'SALE', 'Demo: webshopbestelling', 1, now() - interval '12 days'),
(6, 30, 'INITIAL', 'Demo: eerste oplage', 1, now() - interval '110 days'),
(7, 18, 'INITIAL', 'Demo: eerste oplage', 1, now() - interval '190 days'),
(7, -2, 'SALE', 'Demo: webshopbestelling', 1, now() - interval '5 days'),
(8, 60, 'INITIAL', 'Demo: eerste oplage', 1, now() - interval '330 days'),
(8, -60, 'SALE', 'Demo: uitverkocht', 1, now() - interval '60 days');

-- ---- posts: news and events -------------------------------------------
INSERT INTO posts (id, slug, type, title, intro, body, event_at, event_end_at, place, book_id, author_id, status, published_at)
OVERRIDING SYSTEM VALUE VALUES
(1, 'demo-inhoud', 'NEWS',
 '{"nl":"Let op: dit is demo-inhoud","ku":"Balkêşî: ev naveroka nimûneyê ye","ar":"تنبيه: هذا محتوى تجريبي","en":"Please note: this is demo content"}',
 '{"nl":"Alle boeken, auteurs, prijzen en cijfers op deze installatie zijn verzonnen.","ku":"Hemû pirtûk, nivîskar, biha û hejmar li ser vê sazkirinê xeyalî ne.","ar":"جميع الكتب والمؤلفين والأسعار والأرقام في هذا التثبيت متخيَّلة.","en":"Every book, author, price and figure in this installation is invented."}',
 '{"nl":"Deze website draait met demodata, zodat alle schermen iets laten zien. Geen van de auteurs, boeken, bestellingen of bedragen bestaat echt. Zet SOZ_DEMO_DATA op false om met een lege database te werken.","ku":"Ev malper bi daneyên nimûne dixebite. Tu nivîskar, pirtûk an bihayek rast nîne.","ar":"يعمل هذا الموقع ببيانات تجريبية. لا وجود حقيقي لأي من المؤلفين أو الكتب أو المبالغ.","en":"This website runs on demo data so that every screen shows something. None of the authors, books, orders or amounts are real. Set SOZ_DEMO_DATA to false for an empty database."}',
 NULL, NULL, NULL, NULL, NULL, 'PUBLISHED', now() - interval '340 days'),
(2, 'presentatie-deriye-bedengiye', 'PRESENTATION',
 '{"nl":"Boekpresentatie: De deur van de stilte","ku":"Pêşkêşkirina pirtûkê: Deriyê Bêdengiyê","ar":"حفل إشهار كتاب: باب الصمت","en":"Book presentation: The Door of Silence"}',
 '{"nl":"Rojîn Elend leest voor uit haar nieuwe roman, met muziek en een gesprek.","ku":"Rojîn Elend ji romana xwe ya nû dixwîne.","ar":"تقرأ روژين إلند من روايتها الجديدة.","en":"Rojîn Elend reads from her new novel."}',
 '{"nl":"Een avond met lezingen in het Koerdisch en het Nederlands, muziek en een gesprek met de uitgever. Toegang is gratis, aanmelden wordt op prijs gesteld.","ku":"Êvarek bi xwendin bi kurdî û hollandî, muzîk û sohbet.","ar":"أمسية قراءات بالكردية والهولندية مع موسيقى وحوار.","en":"An evening of readings in Kurdish and Dutch, with music and a conversation."}',
 (DATE '2027-01-18' + time '19:30') AT TIME ZONE 'Europe/Amsterdam',
 (DATE '2027-01-18' + time '22:00') AT TIME ZONE 'Europe/Amsterdam',
 'Amsterdam', 1, 1, 'PUBLISHED', now() - interval '20 days'),
(3, 'signeersessie-utrecht', 'SIGNING',
 '{"nl":"Signeersessie in Utrecht","ku":"Danişîna îmzeyê li Utrecht","ar":"جلسة توقيع في أوترخت","en":"Signing session in Utrecht"}',
 '{"nl":"Jasper van de Meeren signeert De stilte van de rivier.","ku":"Jasper van de Meeren pirtûka xwe îmze dike.","ar":"ياسبر فان دي ميرن يوقّع كتابه.","en":"Jasper van de Meeren signs his novel."}',
 '{"nl":"Van 14.00 tot 16.00 uur in de boekhandel. Loop gerust binnen; een exemplaar meenemen mag ook.","ku":"Ji saet 14:00 heta 16:00 li pirtûkfiroşê.","ar":"من الساعة 14:00 حتى 16:00 في المكتبة.","en":"From 14:00 to 16:00 at the bookshop."}',
 (DATE '2027-02-22' + time '14:00') AT TIME ZONE 'Europe/Amsterdam',
 (DATE '2027-02-22' + time '16:00') AT TIME ZONE 'Europe/Amsterdam',
 'Utrecht', 5, 4, 'PUBLISHED', now() - interval '10 days'),
(4, 'boekenbeurs-frankfurt', 'FAIR',
 '{"nl":"Soz op de boekenbeurs","ku":"Soz li pêşangeha pirtûkan","ar":"سوز في معرض الكتاب","en":"Soz at the book fair"}',
 '{"nl":"Wij waren aanwezig met onze Koerdische en Arabische titels.","ku":"Em bi pirtûkên xwe yên kurdî û erebî amade bûn.","ar":"كنا حاضرين بعناويننا الكردية والعربية.","en":"We attended with our Kurdish and Arabic titles."}',
 '{"nl":"Drie dagen gesprekken met vertalers, uitgevers en boekhandels uit tien landen. Demonstratie-inhoud.","ku":"Sê rojan sohbet bi wergêr û weşanxaneyan re. Naveroka nimûneyê.","ar":"ثلاثة أيام من اللقاءات مع المترجمين والناشرين. محتوى تجريبي.","en":"Three days of conversations with translators and publishers. Demonstration content."}',
 (DATE '2026-10-14' + time '09:00') AT TIME ZONE 'Europe/Amsterdam',
 (DATE '2026-10-16' + time '18:00') AT TIME ZONE 'Europe/Amsterdam',
 'Frankfurt', NULL, NULL, 'PUBLISHED', now() - interval '70 days'),
(5, 'interview-lamia-al-qamar', 'INTERVIEW',
 '{"nl":"Interview met Lamia al-Qamar","ku":"Hevpeyvîn bi Lamia al-Qamar re","ar":"حوار مع لمياء القمر","en":"Interview with Lamia al-Qamar"}',
 '{"nl":"Over de stad als personage.","ku":"Li ser bajêr wek karakter.","ar":"عن المدينة بوصفها شخصية.","en":"On the city as a character."}',
 '{"nl":"Een gesprek over haar roman, het schrijven in het Arabisch in Nederland en de vertaling die eraan komt. Demonstratie-inhoud.","ku":"Sohbetek li ser romana wê. Naveroka nimûneyê.","ar":"حوار عن روايتها والكتابة بالعربية في هولندا. محتوى تجريبي.","en":"A conversation about her novel and writing in Arabic in the Netherlands. Demonstration content."}',
 NULL, NULL, NULL, 3, 3, 'PUBLISHED', now() - interval '45 days'),
(6, 'nieuwe-titel-woorden-zonder-grenzen', 'NEWS',
 '{"nl":"Nieuw: Woorden zonder grenzen","ku":"Nû: Peyvên Bê Sînor","ar":"جديد: كلمات بلا حدود","en":"New: Words Without Borders"}',
 '{"nl":"Veertien essays over vertalen, nu verkrijgbaar.","ku":"Çardeh gotar li ser wergerê, niha berdest e.","ar":"أربع عشرة مقالة عن الترجمة، متوفرة الآن.","en":"Fourteen essays on translation, available now."}',
 '{"nl":"De bundel verschijnt in een oplage van driehonderd exemplaren. Demonstratie-inhoud.","ku":"Berhevok di sêsed nusxeyan de derdikeve. Naveroka nimûneyê.","ar":"يصدر الكتاب في ثلاثمائة نسخة. محتوى تجريبي.","en":"The collection appears in three hundred copies. Demonstration content."}',
 NULL, NULL, NULL, 6, 4, 'PUBLISHED', now() - interval '110 days');

-- ---- shop: the four worked-through orders of the example ---------------
INSERT INTO orders (id, number, token, status, user_id, email, first_name, last_name, phone,
                    address_line1, postal_code, city, country, language,
                    items_total, shipping_amount, discount_amount, vat_amount, total,
                    quote_expires_at, payment_due_at, tracking_code, carrier,
                    created_at, paid_at, packed_at, shipped_at)
OVERRIDING SYSTEM VALUE VALUES
(1, '2026-100001', 'demo-token-order-100001', 'SHIPPED', 4, 'lezer@demo.sozpublishing.nl', 'Demo', 'Lezer', '+31 6 00000000',
 'Leesweg 12', '3511 AB', 'Utrecht', 'NL', 'nl', 24.50, 4.95, 0.00, 2.43, 29.45,
 NULL, NULL, 'DEMO3SX00012345', 'PostNL',
 now() - interval '12 days', now() - interval '12 days', now() - interval '11 days', now() - interval '10 days'),
(2, '2026-100002', 'demo-token-order-100002', 'PAID', NULL, 'gast@demo.sozpublishing.nl', 'Demo', 'Gast', NULL,
 'Gaststraat 4', '1012 AB', 'Amsterdam', 'NL', 'en', 46.00, 4.95, 0.00, 4.21, 50.95,
 NULL, NULL, NULL, NULL,
 now() - interval '5 days', now() - interval '5 days', NULL, NULL),
(3, '2026-100003', 'demo-token-quote-100003', 'QUOTE', 4, 'lezer@demo.sozpublishing.nl', 'Demo', 'Lezer', NULL,
 'Leesweg 12', '3511 AB', 'Utrecht', 'NL', 'nl', 18.50, 4.95, 0.00, 1.94, 23.45,
 now() + interval '9 days', NULL, NULL, NULL,
 now() - interval '5 days', NULL, NULL, NULL),
(4, '2026-100004', 'demo-token-order-100004', 'PENDING_PAYMENT', NULL, 'wachtend@demo.sozpublishing.nl', 'Demo', 'Wachtend', NULL,
 'Wachtlaan 9', '9711 AA', 'Groningen', 'NL', 'nl', 22.50, 4.95, 0.00, 2.27, 27.45,
 NULL, now() + interval '40 minutes', NULL, NULL,
 now() - interval '20 minutes', NULL, NULL, NULL);

INSERT INTO order_items (order_id, book_id, title, language, quantity, unit_price, vat_rate, fixed_price, line_total, line_vat) VALUES
(1, 5, 'De stilte van de rivier', 'nl', 1, 24.50, 9.00, true,  24.50, 2.02),
(2, 7, 'Letters Across Borders',  'en', 2, 23.00, 9.00, false, 46.00, 3.80),
(3, 2, 'Çiyayê Bîranînan',        'ku', 1, 18.50, 9.00, false, 18.50, 1.53),
(4, 3, 'مدينة الضوء',              'ar', 1, 22.50, 9.00, false, 22.50, 1.86);

INSERT INTO payments (order_id, provider, provider_payment_id, status, amount, currency, method, paid_at, created_at) VALUES
(1, 'test', 'demo_tr_100001', 'PAID', 29.45, 'EUR', 'ideal', now() - interval '12 days', now() - interval '12 days'),
(2, 'test', 'demo_tr_100002', 'PAID', 50.95, 'EUR', 'creditcard', now() - interval '5 days', now() - interval '5 days'),
(4, 'test', 'demo_tr_100004', 'OPEN', 27.45, 'EUR', NULL, NULL, now() - interval '20 minutes');

-- ---- shop: twenty more orders, so every status and screen has volume ----
INSERT INTO orders (id, number, token, status, user_id, email, first_name, last_name, phone,
                    address_line1, postal_code, city, country, language,
                    items_total, shipping_amount, discount_amount, vat_amount, total,
                    quote_expires_at, payment_due_at, tracking_code, carrier,
                    created_at, paid_at, packed_at, shipped_at, delivered_at, cancelled_at, refunded_at)
OVERRIDING SYSTEM VALUE VALUES
(5, '2026-100005', 'demo-token-order-100005', 'DELIVERED', 4, 'lezer@demo.sozpublishing.nl', 'Demo', 'Lezer', NULL,
 'Leesweg 12', '3511 AB', 'Utrecht', 'NL', 'nl', 23.00, 4.95, 0.00, 2.31, 27.95,
 NULL, NULL, 'DEMO3SX00012346', 'PostNL',
 now() - interval '95 days', now() - interval '95 days', now() - interval '94 days', now() - interval '93 days', now() - interval '91 days', NULL, NULL),
(6, '2026-100006', 'demo-token-order-100006', 'DELIVERED', NULL, 'koper@demo.sozpublishing.nl', 'Demo', 'Koper', NULL,
 'Koperstraat 18', '3011 AA', 'Rotterdam', 'NL', 'nl', 44.40, 4.95, 0.00, 4.07, 49.35,
 NULL, NULL, 'DEMO-DHL-0001', 'DHL',
 now() - interval '88 days', now() - interval '88 days', now() - interval '87 days', now() - interval '86 days', now() - interval '84 days', NULL, NULL),
(7, '2026-100007', 'demo-token-order-100007', 'SHIPPED', NULL, 'student@demo.sozpublishing.nl', 'Demo', 'Student', NULL,
 'Studielaan 3', '6511 AB', 'Nijmegen', 'NL', 'nl', 37.00, 4.95, 0.00, 3.47, 41.95,
 NULL, NULL, 'DEMO3SX00012347', 'PostNL',
 now() - interval '30 days', now() - interval '30 days', now() - interval '29 days', now() - interval '28 days', NULL, NULL, NULL),
(8, '2026-100008', 'demo-token-order-100008', 'SHIPPED', 4, 'lezer@demo.sozpublishing.nl', 'Demo', 'Lezer', '+31 6 00000000',
 'Leesweg 12', '3511 AB', 'Utrecht', 'NL', 'nl', 21.80, 4.95, 0.00, 2.21, 26.75,
 NULL, NULL, 'DEMO-DHL-0002', 'DHL',
 now() - interval '21 days', now() - interval '21 days', now() - interval '20 days', now() - interval '19 days', NULL, NULL, NULL),
(9, '2026-100009', 'demo-token-order-100009', 'PACKED', NULL, 'bibliotheek@demo.sozpublishing.nl', 'Demo', 'Bibliotheek', NULL,
 'Boekenplein 1', '2511 AA', 'Den Haag', 'NL', 'nl', 67.50, 4.95, 0.00, 5.98, 72.45,
 NULL, NULL, NULL, NULL,
 now() - interval '9 days', now() - interval '9 days', now() - interval '8 days', NULL, NULL, NULL, NULL),
(10, '2026-100010', 'demo-token-order-100010', 'PAID', NULL, 'boekwinkel@demo.sozpublishing.nl', 'Demo', 'Boekwinkel', NULL,
 'Winkelstraat 7', '2311 AB', 'Leiden', 'NL', 'nl', 39.80, 4.95, 0.00, 3.70, 44.75,
 NULL, NULL, NULL, NULL,
 now() - interval '6 days', now() - interval '6 days', NULL, NULL, NULL, NULL, NULL),
(11, '2026-100011', 'demo-token-order-100011', 'PAID', 4, 'lezer@demo.sozpublishing.nl', 'Demo', 'Lezer', NULL,
 'Leesweg 12', '3511 AB', 'Utrecht', 'NL', 'nl', 47.50, 4.95, 0.00, 4.33, 52.45,
 NULL, NULL, NULL, NULL,
 now() - interval '4 days', now() - interval '4 days', NULL, NULL, NULL, NULL, NULL),
(12, '2026-100012', 'demo-token-order-100012', 'PENDING_PAYMENT', NULL, 'nieuw@demo.sozpublishing.nl', 'Demo', 'Nieuw', NULL,
 'Nieuwstraat 22', '5611 AA', 'Eindhoven', 'NL', 'nl', 18.50, 4.95, 0.00, 1.94, 23.45,
 NULL, now() + interval '50 minutes', NULL, NULL,
 now() - interval '10 minutes', NULL, NULL, NULL, NULL, NULL, NULL),
(13, '2026-100013', 'demo-token-order-100013', 'PENDING_PAYMENT', NULL, 'haast@demo.sozpublishing.nl', 'Demo', 'Haast', NULL,
 'Haastweg 5', '4811 AB', 'Breda', 'NL', 'en', 46.00, 4.95, 0.00, 4.21, 50.95,
 NULL, now() + interval '25 minutes', NULL, NULL,
 now() - interval '35 minutes', NULL, NULL, NULL, NULL, NULL, NULL),
(14, '2026-100014', 'demo-token-order-100014', 'EXPIRED', NULL, 'verlopen@demo.sozpublishing.nl', 'Demo', 'Verlopen', NULL,
 'Verlopenlaan 2', '6811 AA', 'Arnhem', 'NL', 'nl', 21.80, 4.95, 0.00, 2.21, 26.75,
 NULL, now() - interval '14 days', NULL, NULL,
 now() - interval '14 days', NULL, NULL, NULL, NULL, NULL, NULL),
(15, '2026-100015', 'demo-token-order-100015', 'CANCELLED', 4, 'lezer@demo.sozpublishing.nl', 'Demo', 'Lezer', NULL,
 'Leesweg 12', '3511 AB', 'Utrecht', 'NL', 'nl', 19.90, 4.95, 0.00, 2.05, 24.85,
 NULL, NULL, NULL, NULL,
 now() - interval '40 days', NULL, NULL, NULL, NULL, now() - interval '39 days', NULL),
(16, '2026-100016', 'demo-token-order-100016', 'REFUNDED', NULL, 'retour@demo.sozpublishing.nl', 'Demo', 'Retour', NULL,
 'Retourpad 11', '6211 AA', 'Maastricht', 'NL', 'nl', 24.50, 4.95, 0.00, 2.43, 29.45,
 NULL, NULL, 'DEMO3SX00012348', 'PostNL',
 now() - interval '60 days', now() - interval '60 days', now() - interval '59 days', now() - interval '58 days', NULL, NULL, now() - interval '50 days'),
(17, '2026-100017', 'demo-token-quote-100017', 'QUOTE', 4, 'lezer@demo.sozpublishing.nl', 'Demo', 'Lezer', NULL,
 'Leesweg 12', '3511 AB', 'Utrecht', 'NL', 'nl', 45.00, 4.95, 0.00, 4.13, 49.95,
 now() + interval '11 days', NULL, NULL, NULL,
 now() - interval '3 days', NULL, NULL, NULL, NULL, NULL, NULL),
(18, '2026-100018', 'demo-token-quote-100018', 'QUOTE', NULL, 'school@demo.sozpublishing.nl', 'Demo', 'School', NULL,
 'Schoolstraat 40', '8011 AA', 'Zwolle', 'NL', 'nl', 59.70, 4.95, 0.00, 5.34, 64.65,
 now() + interval '5 days', NULL, NULL, NULL,
 now() - interval '9 days', NULL, NULL, NULL, NULL, NULL, NULL),
(19, '2026-100019', 'demo-token-order-100019', 'DELIVERED', NULL, 'bellezer@demo.sozpublishing.nl', 'Demo', 'Belgisch', NULL,
 'Boekenstraat 9', '2000', 'Antwerpen', 'BE', 'nl', 23.00, 9.95, 0.00, 2.72, 32.95,
 NULL, NULL, 'DEMO-BPOST-0001', 'bpost',
 now() - interval '70 days', now() - interval '70 days', now() - interval '69 days', now() - interval '68 days', now() - interval '65 days', NULL, NULL),
(20, '2026-100020', 'demo-token-order-100020', 'SHIPPED', NULL, 'deleser@demo.sozpublishing.nl', 'Demo', 'Leser', NULL,
 'Buchweg 14', '50667', 'Köln', 'DE', 'en', 17.50, 9.95, 0.00, 2.26, 27.45,
 NULL, NULL, 'DEMO-DHL-0003', 'DHL',
 now() - interval '45 days', now() - interval '45 days', now() - interval '44 days', now() - interval '43 days', NULL, NULL, NULL),
(21, '2026-100021', 'demo-token-order-100021', 'PAID', NULL, 'koper@demo.sozpublishing.nl', 'Demo', 'Koper', NULL,
 'Koperstraat 18', '3011 AA', 'Rotterdam', 'NL', 'nl', 43.60, 4.95, 0.00, 4.01, 48.55,
 NULL, NULL, NULL, NULL,
 now() - interval '16 days', now() - interval '16 days', NULL, NULL, NULL, NULL, NULL),
(22, '2026-100022', 'demo-token-order-100022', 'DELIVERED', 4, 'lezer@demo.sozpublishing.nl', 'Demo', 'Lezer', NULL,
 'Leesweg 12', '3511 AB', 'Utrecht', 'NL', 'nl', 40.30, 4.95, 0.00, 3.74, 45.25,
 NULL, NULL, 'DEMO3SX00012349', 'PostNL',
 now() - interval '120 days', now() - interval '120 days', now() - interval '119 days', now() - interval '118 days', now() - interval '115 days', NULL, NULL),
(23, '2026-100023', 'demo-token-order-100023', 'SHIPPED', NULL, 'student@demo.sozpublishing.nl', 'Demo', 'Student', NULL,
 'Studielaan 3', '6511 AB', 'Nijmegen', 'NL', 'nl', 49.00, 4.95, 0.00, 4.46, 53.95,
 NULL, NULL, 'DEMO-DHL-0004', 'DHL',
 now() - interval '8 days', now() - interval '8 days', now() - interval '7 days', now() - interval '7 days', NULL, NULL, NULL),
(24, '2026-100024', 'demo-token-order-100024', 'CANCELLED', NULL, 'bibliotheek@demo.sozpublishing.nl', 'Demo', 'Bibliotheek', NULL,
 'Boekenplein 1', '2511 AA', 'Den Haag', 'NL', 'nl', 22.50, 4.95, 0.00, 2.27, 27.45,
 NULL, NULL, NULL, NULL,
 now() - interval '5 days', NULL, NULL, NULL, NULL, now() - interval '5 days', NULL);

INSERT INTO order_items (order_id, book_id, title, language, quantity, unit_price, vat_rate, fixed_price, line_total, line_vat) VALUES
(5,  7, 'Letters Across Borders',  'en', 1, 23.00, 9.00, false, 23.00, 1.90),
(6,  5, 'De stilte van de rivier', 'nl', 1, 24.50, 9.00, true,  24.50, 2.02),
(6,  6, 'Woorden zonder grenzen',  'nl', 1, 19.90, 9.00, true,  19.90, 1.64),
(7,  2, 'Çiyayê Bîranînan',        'ku', 2, 18.50, 9.00, false, 37.00, 3.06),
(8,  1, 'Deriyê Bêdengiyê',        'ku', 1, 21.80, 9.00, false, 21.80, 1.80),
(9,  3, 'مدينة الضوء',              'ar', 3, 22.50, 9.00, false, 67.50, 5.57),
(10, 6, 'Woorden zonder grenzen',  'nl', 2, 19.90, 9.00, true,  39.80, 3.29),
(11, 5, 'De stilte van de rivier', 'nl', 1, 24.50, 9.00, true,  24.50, 2.02),
(11, 7, 'Letters Across Borders',  'en', 1, 23.00, 9.00, false, 23.00, 1.90),
(12, 2, 'Çiyayê Bîranînan',        'ku', 1, 18.50, 9.00, false, 18.50, 1.53),
(13, 7, 'Letters Across Borders',  'en', 2, 23.00, 9.00, false, 46.00, 3.80),
(14, 1, 'Deriyê Bêdengiyê',        'ku', 1, 21.80, 9.00, false, 21.80, 1.80),
(15, 6, 'Woorden zonder grenzen',  'nl', 1, 19.90, 9.00, true,  19.90, 1.64),
(16, 5, 'De stilte van de rivier', 'nl', 1, 24.50, 9.00, true,  24.50, 2.02),
(17, 3, 'مدينة الضوء',              'ar', 2, 22.50, 9.00, false, 45.00, 3.72),
(18, 6, 'Woorden zonder grenzen',  'nl', 3, 19.90, 9.00, true,  59.70, 4.93),
(19, 7, 'Letters Across Borders',  'en', 1, 23.00, 9.00, false, 23.00, 1.90),
(20, 8, 'The Quiet Press',         'en', 1, 17.50, 9.00, false, 17.50, 1.44),
(21, 1, 'Deriyê Bêdengiyê',        'ku', 2, 21.80, 9.00, false, 43.60, 3.60),
(22, 1, 'Deriyê Bêdengiyê',        'ku', 1, 21.80, 9.00, false, 21.80, 1.80),
(22, 2, 'Çiyayê Bîranînan',        'ku', 1, 18.50, 9.00, false, 18.50, 1.53),
(23, 5, 'De stilte van de rivier', 'nl', 2, 24.50, 9.00, true,  49.00, 4.05),
(24, 3, 'مدينة الضوء',              'ar', 1, 22.50, 9.00, false, 22.50, 1.86);

INSERT INTO payments (order_id, provider, provider_payment_id, status, amount, currency, method, paid_at, created_at) VALUES
(5,  'test', 'demo_tr_100005', 'PAID',      27.95, 'EUR', 'ideal',      now() - interval '95 days', now() - interval '95 days'),
(6,  'test', 'demo_tr_100006', 'PAID',      49.35, 'EUR', 'ideal',      now() - interval '88 days', now() - interval '88 days'),
(7,  'test', 'demo_tr_100007', 'PAID',      41.95, 'EUR', 'bancontact', now() - interval '30 days', now() - interval '30 days'),
(8,  'test', 'demo_tr_100008', 'PAID',      26.75, 'EUR', 'ideal',      now() - interval '21 days', now() - interval '21 days'),
(9,  'test', 'demo_tr_100009', 'PAID',      72.45, 'EUR', 'banktransfer', now() - interval '9 days', now() - interval '9 days'),
(10, 'test', 'demo_tr_100010', 'PAID',      44.75, 'EUR', 'ideal',      now() - interval '6 days', now() - interval '6 days'),
(11, 'test', 'demo_tr_100011', 'PAID',      52.45, 'EUR', 'creditcard', now() - interval '4 days', now() - interval '4 days'),
(12, 'test', 'demo_tr_100012', 'OPEN',      23.45, 'EUR', NULL, NULL, now() - interval '10 minutes'),
(13, 'test', 'demo_tr_100013', 'OPEN',      50.95, 'EUR', NULL, NULL, now() - interval '35 minutes'),
(14, 'test', 'demo_tr_100014', 'EXPIRED',   26.75, 'EUR', NULL, NULL, now() - interval '14 days'),
(15, 'test', 'demo_tr_100015', 'CANCELLED', 24.85, 'EUR', NULL, NULL, now() - interval '40 days'),
(16, 'test', 'demo_tr_100016', 'REFUNDED',  29.45, 'EUR', 'ideal',      now() - interval '60 days', now() - interval '60 days'),
(19, 'test', 'demo_tr_100019', 'PAID',      32.95, 'EUR', 'bancontact', now() - interval '70 days', now() - interval '70 days'),
(20, 'test', 'demo_tr_100020', 'PAID',      27.45, 'EUR', 'creditcard', now() - interval '45 days', now() - interval '45 days'),
(21, 'test', 'demo_tr_100021', 'PAID',      48.55, 'EUR', 'ideal',      now() - interval '16 days', now() - interval '16 days'),
(22, 'test', 'demo_tr_100022', 'PAID',      45.25, 'EUR', 'ideal',      now() - interval '120 days', now() - interval '120 days'),
(23, 'test', 'demo_tr_100023', 'PAID',      53.95, 'EUR', 'creditcard', now() - interval '8 days', now() - interval '8 days'),
(24, 'test', 'demo_tr_100024', 'CANCELLED', 27.45, 'EUR', NULL, NULL, now() - interval '5 days');

INSERT INTO discount_codes (code, percentage, starts_on, ends_on, max_uses, used_count, active) VALUES
('WELKOM10', 10.00, DATE '2026-01-01', DATE '2027-12-31', 500, 3, true),
('ZOMER26', 15.00, DATE '2026-06-01', DATE '2026-08-31', 100, 12, false);

-- ---- publishing: manuscripts, projects, events, notifications ----------
INSERT INTO manuscripts (id, name, email, phone, language, title, genre, summary, status, note, created_at)
OVERRIDING SYSTEM VALUE VALUES
(1, 'Demo Inzender', 'inzender@demo.sozpublishing.nl', '+31 6 11111111', 'nl', 'Het huis aan de dijk', 'roman',
 'Demonstratie-inhoud. Een roman over drie generaties in een huis aan de dijk.', 'RECEIVED', NULL, now() - interval '6 days'),
(2, 'Demo Şandar', 'sandar@demo.sozpublishing.nl', NULL, 'ku', 'Rêwîtiya Dawî', 'kortverhaal',
 'Naveroka nimûneyê. Berhevokeke çîrokên kurt.', 'IN_REVIEW', 'Demo: eerste lezing gepland.', now() - interval '25 days');

INSERT INTO projects (id, author_id, book_id, manuscript_id, title, language, phase, phase_changed_at,
                      approval_asked_at, approved_at, internal_note, expected_publication, created_at)
OVERRIDING SYSTEM VALUE VALUES
(1, 1, 1, NULL, 'Deriyê Bêdengiyê', 'ku', 'PUBLICATION', now() - interval '290 days', now() - interval '320 days', now() - interval '318 days', 'Demo: afgerond project.', DATE '2026-03-01', now() - interval '420 days'),
(2, 3, 4, NULL, 'ظلال النهر', 'ar', 'PRINTING', now() - interval '15 days', now() - interval '40 days', now() - interval '38 days', 'Demo: drukproef goedgekeurd.', DATE '2027-03-01', now() - interval '200 days'),
(3, 1, NULL, NULL, 'Bîra Çiyê', 'ku', 'AUTHOR_APPROVAL', now() - interval '4 days', now() - interval '4 days', NULL, 'Demo: wacht op akkoord van de schrijver.', DATE '2027-06-01', now() - interval '120 days'),
(4, 4, NULL, 1, 'Het huis aan de dijk', 'nl', 'EDITING', now() - interval '2 days', NULL, NULL, 'Demo: redactie gestart.', DATE '2027-09-01', now() - interval '30 days');

INSERT INTO project_events (project_id, kind, from_phase, to_phase, note, internal_note, created_by, created_at) VALUES
(1, 'PHASE_CHANGE', 'PRINTING', 'PUBLICATION', 'Het boek is verschenen. Gefeliciteerd!', NULL, 2, now() - interval '290 days'),
(2, 'PHASE_CHANGE', 'AUTHOR_APPROVAL', 'PRINTING', 'De drukker is gestart.', 'Demo: oplage 300.', 2, now() - interval '15 days'),
(3, 'PHASE_CHANGE', 'DESIGN', 'AUTHOR_APPROVAL', 'De vormgeving is klaar. Wil je de proef bekijken en akkoord geven?', NULL, 2, now() - interval '4 days'),
(4, 'PHASE_CHANGE', 'INTAKE', 'EDITING', 'We zijn begonnen met de redactie.', 'Demo: eerste ronde.', 2, now() - interval '2 days');

INSERT INTO notifications (user_id, type, message_key, params, project_id, link, read_at, created_at) VALUES
(3, 'PROJECT_APPROVAL', 'notification.project.approval', '{"project":"Bîra Çiyê"}', 3, '/writer/projects/' || (SELECT public_id FROM projects WHERE id = 3), NULL, now() - interval '4 days'),
(3, 'PROJECT_PHASE', 'notification.project.phase', '{"project":"Deriyê Bêdengiyê","phase":"PUBLICATION"}', 1, '/writer/projects/' || (SELECT public_id FROM projects WHERE id = 1), now() - interval '280 days', now() - interval '290 days'),
(3, 'ROYALTY', 'notification.royalty.updated', '{"book":"Deriyê Bêdengiyê"}', NULL, '/writer/royalties', NULL, now() - interval '28 days');

-- ---- reviews, favourites, newsletter -----------------------------------
INSERT INTO reviews (book_id, user_id, rating, title, body, status, created_at, approved_at, approved_by) VALUES
(1, 4, 5, 'Prachtig en stil', 'Demonstratie-recensie. Een boek dat je langzaam leest.', 'APPROVED', now() - interval '40 days', now() - interval '39 days', 2),
(5, 4, 4, 'Mooie zomerroman', 'Demonstratie-recensie. De rivier is het mooiste personage.', 'APPROVED', now() - interval '9 days', now() - interval '8 days', 2),
(7, 4, 5, 'Letters that travel', 'Demonstration review. Letters that make you want to translate.', 'PENDING', now() - interval '2 days', NULL, NULL);

INSERT INTO favourites (user_id, book_id, created_at) VALUES
(4, 1, now() - interval '50 days'),
(4, 3, now() - interval '20 days');

INSERT INTO newsletter_subscribers (email, name, locale, wants_books, wants_events, wants_offers, confirmed_at, consent_at, consent_text) VALUES
('lezer@demo.sozpublishing.nl', 'Demo Lezer', 'nl', true, true, true, now() - interval '60 days', now() - interval '60 days', 'demo-consent-v1'),
('abonnee@demo.sozpublishing.nl', 'Demo Abonnee', 'ku', true, true, false, now() - interval '30 days', now() - interval '30 days', 'demo-consent-v1'),
('niet-bevestigd@demo.sozpublishing.nl', 'Demo Onbevestigd', 'ar', true, false, false, NULL, now() - interval '3 days', 'demo-consent-v1');

-- ---- finance -----------------------------------------------------------
-- Book 1 carries the worked example of §9. Books 2 and 5 show the other two models.
INSERT INTO agreements (author_id, book_id, model, share, amount_per_copy, advance, starts_on, note, created_by) VALUES
(1, 1, 'PERCENT_OF_PROFIT', 50.00, NULL, 100.00, DATE '2026-01-01', 'Demo: het rekenvoorbeeld van §9.', 1),
(2, 2, 'PERCENT_OF_SALES',  12.00, NULL,   0.00, DATE '2026-01-01', 'Demo: percentage van de netto-omzet.', 1),
(4, 5, 'FIXED_PER_COPY',     NULL, 2.50,   0.00, DATE '2026-01-01', 'Demo: vast bedrag per verkocht exemplaar.', 1);

INSERT INTO costs (book_id, project_id, description, category, amount, vat_amount, supplier, incurred_on, created_by) VALUES
(1, 1, 'Redactie en correctie', 'EDITING',   450.00,  94.50, 'Demo Redactiebureau', DATE '2026-01-12', 1),
(1, 1, 'Omslag en binnenwerk',  'DESIGN',    300.00,  63.00, 'Demo Studio',         DATE '2026-01-20', 1),
(1, 1, 'Drukwerk 140 exemplaren','PRINTING', 400.00,  36.00, 'Demo Drukkerij',      DATE '2026-02-08', 1),
(1, 1, 'ISBN-aanvraag',          'ISBN',      50.00,  10.50, 'Demo ISBN-bureau',    DATE '2026-02-10', 1),
(2, NULL, 'Drukwerk 50 exemplaren','PRINTING',600.00, 54.00, 'Demo Drukkerij',      DATE '2026-04-18', 1),
(2, NULL, 'Vormgeving',          'DESIGN',    250.00, 52.50, 'Demo Studio',         DATE '2026-04-02', 1),
(5, NULL, 'Drukwerk 25 exemplaren','PRINTING',350.00, 31.50, 'Demo Drukkerij',      DATE '2026-03-30', 1);

-- Book 1: 100 copies, gross 2,180.00, VAT 180.00, net 2,000.00.
INSERT INTO sales (book_id, channel, order_id, sold_on, quantity, gross_amount, vat_amount, net_amount, note, created_by) VALUES
(1, 'WEBSHOP',  NULL, DATE '2026-03-14', 25, 545.00, 45.00, 500.00, 'Demo', 1),
(1, 'BOOKSHOP', NULL, DATE '2026-06-02', 30, 654.00, 54.00, 600.00, 'Demo', 1),
(1, 'EVENT',    NULL, DATE '2026-09-19', 25, 545.00, 45.00, 500.00, 'Demo', 1),
(1, 'WEBSHOP',  NULL, DATE '2026-11-28', 20, 436.00, 36.00, 400.00, 'Demo', 1),
(2, 'WEBSHOP',  NULL, DATE '2026-05-10', 10, 185.00, 15.28, 169.72, 'Demo', 1),
(2, 'BOOKSHOP', NULL, DATE '2026-10-03',  8, 148.00, 12.22, 135.78, 'Demo', 1),
(8, 'WEBSHOP',  NULL, DATE '2026-02-11', 60, 1050.00, 86.70, 963.30, 'Demo', 1);

-- Every paid demo order has its own ledger rows, as a real paid order would.
INSERT INTO sales (book_id, channel, order_id, order_item_id, sold_on, quantity, gross_amount, vat_amount, net_amount, note, created_by)
SELECT i.book_id, 'WEBSHOP', i.order_id, i.id, (o.paid_at AT TIME ZONE 'Europe/Amsterdam')::date,
       i.quantity, i.line_total, i.line_vat, i.line_total - i.line_vat, 'Demo', NULL
FROM order_items i JOIN orders o ON o.id = i.order_id
WHERE o.paid_at IS NOT NULL AND o.status IN ('PAID', 'PACKED', 'SHIPPED', 'DELIVERED');

INSERT INTO royalty_payouts (author_id, book_id, amount, paid_on, method, reference, note, created_by) VALUES
(2, 2, 25.00, DATE '2026-11-15', 'Bankoverschrijving', 'DEMO-UITBETALING-1', 'Demo: eerste uitbetaling.', 1);

INSERT INTO invoices (id, number, year, sequence, type, status, author_id, order_id, customer_name,
                      customer_address, customer_email, issued_on, due_on, subtotal, vat_amount, total,
                      paid_amount, sent_at, paid_at, created_by)
OVERRIDING SYSTEM VALUE VALUES
(1, '2026-0001', 2026, 1, 'SALE', 'PAID', NULL, 1, 'Demo Lezer',
 'Leesweg 12, 3511 AB Utrecht', 'lezer@demo.sozpublishing.nl', DATE '2026-12-12', DATE '2027-01-11',
 27.02, 2.43, 29.45, 29.45, now() - interval '12 days', now() - interval '12 days', 1),
(2, '2026-0002', 2026, 2, 'ROYALTY', 'SENT', 2, NULL, 'Nûdem Berwarî',
 'Demo-adres 2, Berlin', NULL, DATE '2026-11-15', DATE '2026-12-15',
 25.00, 0.00, 25.00, 0.00, now() - interval '39 days', NULL, 1);

INSERT INTO invoice_lines (invoice_id, description, quantity, unit_price, vat_rate, line_total, line_vat, sort_order) VALUES
(1, 'De stilte van de rivier', 1, 22.48, 9.00, 22.48, 2.02, 0),
(1, 'Verzendkosten',           1,  4.54, 9.00,  4.54, 0.41, 1),
(2, 'Royalty Çiyayê Bîranînan tot 15-11-2026', 1, 25.00, 0.00, 25.00, 0.00, 0);

-- ---- sequences ---------------------------------------------------------
SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT max(id) FROM users));
SELECT setval(pg_get_serial_sequence('authors', 'id'), (SELECT max(id) FROM authors));
SELECT setval(pg_get_serial_sequence('books', 'id'), (SELECT max(id) FROM books));
SELECT setval(pg_get_serial_sequence('posts', 'id'), (SELECT max(id) FROM posts));
SELECT setval(pg_get_serial_sequence('orders', 'id'), (SELECT max(id) FROM orders));
SELECT setval(pg_get_serial_sequence('manuscripts', 'id'), (SELECT max(id) FROM manuscripts));
SELECT setval(pg_get_serial_sequence('projects', 'id'), (SELECT max(id) FROM projects));
SELECT setval(pg_get_serial_sequence('invoices', 'id'), (SELECT max(id) FROM invoices));
