# Художественный атлас — рабочие решения, а не список стилей
Степени доказательности: visual = визуальное наблюдение; documented = автор или upstream описал способ; tested = фактический запуск; art-qualified = положительная независимая художественная оценка на новом сюжете. Никакого art-qualified пока нет.
## A01 — цельная форма до текстуры
AV001, AV013, AV014, AV017, AV019, AV022. Три миниатюрных эскиза, 4 больших значения, силуэты, свет, перспектива. Плавность края и анатомия не заменяются пятнами. Контрпример: v27 сеточная листва, live-duo плоская геометрия. visual/documented.
## A02 — фактура по материалу
AV014 (группы кроны), AV016/022 (волосы и лицо), AV018 (вода), AV021 (шерсть, атрибуция не проверена). Вода: отдельная форма отражения, короткие горизонтальные разрывы; волосы/шерсть: направление по объёму, только некоторые острые пряди; ткань: связные широкие складки, контраст в местах перегиба. Не применять один шум или равные полосы ко всему.
## A03 — мягкие и резкие края
AV016, AV017, AV019, AV022. Ближайший фокус и контактные края чётче, часть дальних и внутренних краёв теряется. Движок v6 load=0, soft brush, edge, taper; реально запущен в studio, но полноценная портретная проверка не выполнена.
## A04 — декоративная плоскость
AV013, AV015, AV017, AV020, AV023, AV024. Если плоская графика выбрана сознательно, цветовые массы и силуэты важнее имитации объёма. Сильные перекрытия, варьирование повторов, ограниченная палитра и чистая конструкция. Native playbook upstream: cover outside-in, calligraphy pen, selective glaze.
## A05 — выразительное направление
AV001, AV014, AV018, AV025; Van Gogh-inspired AV030 ещё требует повторной сверки. Постимпрессионизм: связанные кривые, переменный размер и давление, цветовой контраст в крупных группах, не конфетти. Сравнение actual night-impasto и revised показало, что смена генератора поля на связные траектории улучшила читаемость неба по собственной оценке; фигуры всё ещё слабые. Не считать независимым художественным успехом.
## A06 — источники процесса
Pat Hines, https://www.youtube.com/watch?v=3eKBiEeag1A , ранее изучена расшифровка: бумажная миниатюра, свободный эскиз Paint, чистовые линии, локальный цвет, светотень и избирательная детализация; замена цвета ластиком с правой кнопкой. Видео целиком не просмотрено. Готовые руководства ms-paint-mcp/LESSONS.md и oil-paint-agents/STUDIO_METHOD.md, PAINTER_GUIDE.md, LESSONS.md — документированные методы; их исходная квалификация не равна квалификации нашей системы.
## A07 — перенос в код
artistic-engine-v01/styles.json: обязательный выбор техники и материала до плана. Не использовать night-impasto для реалистичного лица или декоративной пиксельной иллюстрации по умолчанию. Отдельные backend и профили, отдельные acceptance gates; два executable profile проверены только на одной сцене. Все визуальные источники сохранять с автором/URL и точным статусом.

## A08 — composition, contact and medium
AV032–AV034: calm silhouettes and selectively intense accents; graphic flatness as intentional style. In the new pear study, A01–A04 were applied with three value sketches, reviewed stages, and contact-shadow correction. Cloth still reads as tubular, wall bands and faceted fruit remain. Broad midtones help, but repeated bands are not a finished surface. Watercolour requires paper-reserved lights and a separate medium; upstream sources verified but runtime blocked. No art qualification.

## A09-A12 вЂ” lessons from cumulative v03-v07
Stage geometry and contact before rendering; actual seated figure, arch, lamp and interior examined. Aquarelle: preserve paper whites, use irregular dry pulls and wet charges; late lifting may create pale streaks. Fusain: connected broad tonal groups before feather or fur texture. Material substitution does not repair anatomy. v06 five explicit routes tested, no silent fallback. v07 tonal interior: nested depth, small luminous focal area, broad quiet masses, selective edges. RGB refinement admitted only one wall glaze stroke despite visible excessive texture; broad correction still insufficient. See each version's LESSONS_RU.md and v07/art-direction.json. No art-qualified style. AV035 added; 29 individually documented Paint previews, 6 provisional and 7 unreconciled excluded.

## A13 - contrast hierarchy versus believable material
Recovered v08 coast and lighthouse show clear focal hierarchy but angular rock planes and repetitive horizontal reflection. Observed in derived 300px previews, not full-size review. Plan plausible material structure and varied mark spacing before paint; do not rely on late global texture.
