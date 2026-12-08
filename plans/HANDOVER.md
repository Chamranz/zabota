# Передача задачи: состояние и следующие шаги

Обновлено: 2026-12-06. Стек: Next.js 15 App Router + TypeScript + Prisma + PostgreSQL (Docker, порт 5433).

## 1. Что уже сделано (задачи 1–14)

| Область | Файлы | Статус |
|---|---|---|
| План и правила | [`plans/mvp-plan.md`](mvp-plan.md), [`plans/implementation-rules.md`](implementation-rules.md) | готово |
| Дизайн-токены из брендбука | [`refer/design_rules.md`](../refer/design_rules.md) | готово, геометрия — рабочее предложение |
| Каркас Next.js, Tailwind, CI | [`package.json`](../package.json), [`src/app/globals.css`](../src/app/globals.css), [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) | готово |
| Схема БД, миграции, seed | [`prisma/schema.prisma`](../prisma/schema.prisma), [`prisma/seed.ts`](../prisma/seed.ts) | готово |
| Скоринг и светофор | [`src/core/scoring/`](../src/core/scoring/) | готово, 17 тестов |
| Политика доступа и DTO руководителя | [`src/core/access/`](../src/core/access/) | готово, 12 тестов |
| OTP-вход, сессии, middleware | [`src/server/auth/`](../src/server/auth/), [`src/app/(auth)/`](../src/app/(auth)/), [`src/middleware.ts`](../src/middleware.ts) | готово, проверено в браузере |
| Согласие, матрица, экраны 1–2 | [`src/content/`](../src/content/), [`src/core/consent/`](../src/core/consent/), [`src/server/consent/`](../src/server/consent/), [`src/app/consent/`](../src/app/consent/), [`src/app/invite/`](../src/app/invite/), [`src/components/`](../src/components/) | готово, 19 unit + 2 интеграционных теста |
| Команда, псевдонимы, приглашения | [`src/core/privacy/`](../src/core/privacy/), [`src/core/team/`](../src/core/team/), [`src/server/team/`](../src/server/team/), [`src/db/team/`](../src/db/team/), [`src/app/team/`](../src/app/team/), [`src/app/invite/`](../src/app/invite/) | готово, 19 unit + 2 интеграционных теста |
| Опросы, циклы, автосохранение | [`src/core/survey/`](../src/core/survey/), [`src/db/survey/`](../src/db/survey/), [`src/server/survey/`](../src/server/survey/), [`src/app/(employee)/survey/`](../src/app/%28employee%29/survey/), [`src/components/survey/`](../src/components/survey/) | готово, 21 unit + 3 интеграционных теста |
| Личный результат | [`src/core/result/`](../src/core/result/), [`src/content/help.ts`](../src/content/help.ts), [`src/db/result/`](../src/db/result/), [`src/server/result/`](../src/server/result/), [`src/app/(employee)/result/`](../src/app/%28employee%29/result/) | готово, 15 unit + 4 интеграционных теста |

Проверки: `typecheck`, `lint`, `test` (170 unit-тестов, 30 интеграционных на БД под `RUN_DB_TESTS=1`), `build` — зелёные. Healthcheck отвечает `{"status":"ok"}`. Последняя миграция — `20261207001500_help_signal_display_name`.

## 2. Запуск

```bash
docker compose up -d
cp .env.example .env   # .env уже создан локально, но в git не попадает
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

Дев-сервер может быть уже запущен. Проверка: http://localhost:3000/api/health

## 3. Задача 8 — сделано (экраны 1–2 и согласие)

**Требования:** ФТ-02, ФТ-03, ФТ-04; истории С-1, С-2.

### Что реализовано
- [`src/content/consent.ts`](../src/content/consent.ts) — текст согласия, `CONSENT_VERSION`, разделы и дата редакции.
- [`src/content/visibility.ts`](../src/content/visibility.ts) — матрица «Кто что видит» как данные.
- [`src/core/consent/`](../src/core/consent/) — `canTakeSurvey` с причинами `MISSING | REVOKED | OUTDATED`, SHA-256 документа и IP-хеша, тесты.
- [`src/server/consent/service.ts`](../src/server/consent/service.ts) — `getActiveConsent`, `grantConsent`, `revokeConsent` с каскадом и пересчётом `LeaderRating`, `deleteAccount` с анонимизацией почты.
- [`src/server/consent/require-consent.ts`](../src/server/consent/require-consent.ts) и [`src/app/(employee)/layout.tsx`](../src/app/(employee)/layout.tsx) — consent gate; заглушки `/survey`, `/result`, `/help`.
- [`src/server/consent/actions.ts`](../src/server/consent/actions.ts) — `grantConsentAction`, `revokeConsentAction`, `deleteAccountAction`.
- Экраны [`/invite/[token]`](../src/app/invite/%5Btoken%5D/page.tsx), [`/consent`](../src/app/consent/page.tsx), [`/privacy`](../src/app/privacy/page.tsx), обновлённый [`/profile`](../src/app/profile/page.tsx).
- `CONSENT_IP_PEPPER` в env: отдельная соль для необратимого IP-хеша.

### Критерии приёмки
- [x] Экран «Кто что видит» доступен до согласия и из профиля (ФТ-03).
- [x] Согласие — отдельный документ с версией и хешем; без него опросы недоступны (ФТ-02).
- [x] Отзыв в два нажатия; данные удаляются каскадом (ФТ-04).
- [x] Удаление аккаунта удаляет сессии, OTP, ответы, результаты, сигналы.
- [x] Unit-тесты `canTakeSurvey` и каскада + 2 интеграционных теста на реальной БД.
- [x] Мобильный вид 375px, статусы всегда с текстом.

## 4. Задача 9 — сделано (команда, псевдонимы, приглашения)

**Требования:** ФТ-05, ФТ-06; история Р-1.

### Что реализовано
- [`prisma/schema.prisma`](../prisma/schema.prisma): модель `TeamInvite` с `tokenHash`, `expiresAt`, `revokedAt`, `acceptedCount`; `Team.ownerUserId` уникален. Миграция [`20261129235500_team_invites`](../prisma/migrations/20261129235500_team_invites/migration.sql).
- [`src/core/privacy/identity-crypto.ts`](../src/core/privacy/identity-crypto.ts) — AES-256-GCM, конверт `v1.iv.tag.ciphertext`, AAD `teamId:membershipId`, тесты на чужой ключ и AAD.
- [`src/server/privacy/identity-key.ts`](../src/server/privacy/identity-key.ts) — ключ из `IDENTITY_ENCRYPTION_KEY`; в production обязателен, в dev допустим производный от `SESSION_SECRET`.
- [`src/core/team/`](../src/core/team/) — правила 4–15, TTL 14 дней, хеш токена, выбор свободного псевдонима, DTO без персональных полей.
- [`src/server/team/service.ts`](../src/server/team/service.ts) — `createTeam`, `updateTeamSettings`, `issueInvite`, `revokeInvite`, `acceptInvite`, `ensureAliasForUser`, `resolveInvite`, `getTeamOverview`.
- [`src/db/team/leader-repository.ts`](../src/db/team/leader-repository.ts) — чтение для руководителя без join к пользователям; статический тест [`leader-repository.test.ts`](../src/db/team/leader-repository.test.ts).
- [`src/db/team/member-repository.ts`](../src/db/team/member-repository.ts) — данные своей команды и своего псевдонима.
- [`src/server/auth/actor.ts`](../src/server/auth/actor.ts) — роль берётся из `Membership`, а не из `User.role`.
- [`src/server/team/actions.ts`](../src/server/team/actions.ts) — Server Actions с zod и проверкой прав.
- Экраны [`/team/new`](../src/app/team/new/page.tsx), [`/team`](../src/app/team/page.tsx), обновлённые [`/invite/[token]`](../src/app/invite/%5Btoken%5D/page.tsx), [`/profile`](../src/app/profile/page.tsx), [`/`](../src/app/page.tsx).
- Компоненты [`src/components/team/`](../src/components/team/): создание команды, настройки, выпуск и отзыв ссылки, принятие приглашения.

### Принятые решения
- Одна переиспользуемая ссылка на команду, TTL 14 дней; выпуск новой отзывает старую.
- Отзыв согласия оставляет `Membership` в `ACTIVE`, удаляет `AliasAssignment`; повторная выдача согласия восстанавливает связку через `ensureAliasForUser`.
- Один ключ AES v1, AAD `teamId:membershipId`; ротация и мультиключ — задача 16.
- Повторное приглашение идемпотентно: активный участник не дублируется, `REVOKED` реактивируется, лимит 15 проверяется всегда.
- Набор псевдонимов фиксируется при создании команды; название и частоту можно менять.

### Критерии приёмки
- [x] Руководитель создаёт одну команду, выбирает набор и частоту, получает ссылку.
- [x] Ссылка хранится только хешем, имеет TTL, отзывается и перевыпускается.
- [x] Сотрудник принимает приглашение, получает постоянный псевдоним, связка шифруется AES-256-GCM.
- [x] После 1 принятого появляется готовность к первому циклу; 16-й участник отклоняется.
- [x] Руководитель видит только статусы приглашений и alias-проекции, без join к пользователям.
- [x] Повторное принятие и повторное приглашение идемпотентны.
- [x] Нет ПДн в логах, тесты зелёные, мобильный вид 375px проверен.

### Проверено
- Интеграционные тесты: 4 принятых, отсутствие email в leader-DTO, расшифровка связки, перевыпуск и отзыв ссылки, лимит 15.
- Страницы `/profile`, `/team/new`, `/team`, `/invite/[token]` проверены через серверный рендер; экран приглашения — в браузере на 375px.
- Форма принятия отрисована; серверный сценарий принятия покрыт интеграционным тестом.

## 5. Задача 10 — сделано (опросы, циклы, автосохранение)

**Требования:** ФТ-08, ФТ-10, ФТ-11, С-3, Р-7.

### Что реализовано
- [`src/core/survey/`](../src/core/survey/) — чистый домен: [`window.ts`](../src/core/survey/window.ts) (3 рабочих дня по Москве без DST, `cycleWindowEnd`, `isCycleOpen`, `nextCycleStart`), [`questions.ts`](../src/core/survey/questions.ts) (руководителю 8 вопросов без `LEADER`), [`progress.ts`](../src/core/survey/progress.ts) (первый неотвеченный, прогресс), [`types.ts`](../src/core/survey/types.ts).
- Миграция [`20261130201500_survey_cycle_active_unique`](../prisma/migrations/20261130201500_survey_cycle_active_unique/migration.sql) — частичный уникальный индекс `SurveyCycle_teamId_active_key` (`WHERE status = 'ACTIVE'`).
- [`src/db/survey/repository.ts`](../src/db/survey/repository.ts) — активный/последний цикл, submission с вопросами и ответами, участники с псевдонимом, сводка цикла только счётчиками.
- [`src/server/survey/service.ts`](../src/server/survey/service.ts) — `startCycle`, `getSurveyState`, `saveAnswer`, `submitSurvey`, `closeExpiredCycles`, `getLeaderCycleSummary`.
- [`src/server/survey/leader-ratings.ts`](../src/server/survey/leader-ratings.ts) — общий пересчёт `LeaderRating`; consent-сервис переиспользует его без изменения поведения.
- [`src/server/survey/actions.ts`](../src/server/survey/actions.ts) — Server Actions с zod, проверкой прав и активного согласия.
- Экраны: [`/survey`](../src/app/%28employee%29/survey/page.tsx) (редирект на активный цикл или «нет опроса»), [`/survey/[cycleId]`](../src/app/%28employee%29/survey/%5BcycleId%5D/page.tsx), клиентская форма [`survey-form.tsx`](../src/components/survey/survey-form.tsx); [`/team`](../src/app/team/page.tsx) получил блок цикла и [`StartCycleButton`](../src/components/survey/start-cycle-button.tsx).

### Принятые решения
- Первый цикл запускается вручную кнопкой руководителя; повторный запуск идемпотентен и возвращает существующий цикл.
- Руководитель проходит 8 вопросов (`TASKS` + `TEAM`), `isLeaderSelf = true`; его `Score` пишется, но в `LeaderRating` и цвет команды не входит.
- Окно — конец 3-го рабочего дня по Москве (UTC+3, без DST). Праздники в MVP не учитываются.
- В цикл попадают только `ACTIVE`-участники с `AliasAssignment`; отзыв согласия исключает человека автоматически.
- К концу окна цикл переходит в `CLOSED`; незавершённые `IN_PROGRESS` остаются историей и в агрегатах не учитываются.
- Отправка валидирует полноту, считает баллы только на сервере, пишет `Score`, `SUBMITTED`, `totalSeconds` в одной транзакции и пересчитывает `LeaderRating` при 4+ ответивших.
- Истёкшие циклы закрываются оппортунистически при обращении к сервисам: worker/cron появится в задаче 17.

### Критерии приёмки
- [x] Руководитель запускает цикл после 1 принятого; окно — 3 рабочих дня.
- [x] Активные участники получают `Submission`, руководитель — с `isLeaderSelf = true`.
- [x] Сотрудник проходит 12 вопросов, руководитель — 8, без блока `LEADER`.
- [x] Ответы автосохраняются (upsert) и восстанавливаются после перезагрузки.
- [x] Отправка считает баллы только на сервере и сохраняет `Score`, `SUBMITTED`, `totalSeconds`.
- [x] Поздняя отправка отклоняется, повторный запуск не создаёт дубль.
- [x] Тесты зелёные, 375px проверен, ПДн и ответы в логах отсутствуют.

### Проверено
- Интеграционные тесты: конкурентный запуск без дубля, 12/8 вопросов, upsert ответа, запрет `LEADER` руководителю, `INCOMPLETE`, 3 и 2 `Score`, `LeaderRating` при 4 ответивших, приватность сводки, поздняя отправка и `CLOSED`.
- Consent- и team-интеграционные тесты остались зелёными после выноса пересчёта рейтинга.

## 6. Задача 11 — сделано (личный результат)

**Требования:** ФТ-12, ФТ-13, ФТ-15, ФТ-16, С-4.

### Что реализовано
- [`src/core/result/`](../src/core/result/) — чистый домен: [`selectInterpretation`](../src/core/result/result.ts) с включительными границами, [`selectAdvice`](../src/core/result/result.ts) с приоритетом слабого направления, [`buildPersonalResultView`](../src/core/result/result.ts) как DTO без лишних полей.
- [`src/content/result.ts`](../src/content/result.ts) — подписи зон и направлений, тексты экрана и нейтральный фолбэк интерпретации.
- [`src/content/help.ts`](../src/content/help.ts) — контакты помощи для красной зоны с `sourceUrl`, `checkedAt` и `needsVerification`.
- [`src/db/result/repository.ts`](../src/db/result/repository.ts) — последняя `SUBMITTED`-анкета по своему `membershipId`, интерпретации `v1`, активные практики; без псевдонимов и персональных данных.
- [`src/server/result/service.ts`](../src/server/result/service.ts) — `getPersonalResult` → `NO_RESULT | RESULT`, личный цвет через `personalColor`, у руководителя только `TASKS` и `TEAM`.
- [`src/app/(employee)/result/page.tsx`](../src/app/%28employee%29/result/page.tsx) и [`src/components/result/result-view.tsx`](../src/components/result/result-view.tsx) — пустое состояние, блок цвета, карточки направлений, 2–3 совета, блок помощи, ссылки, mobile-first 375px.
- В [`/profile`](../src/app/profile/page.tsx) добавлена ссылка «Мой результат», чтобы экран был доступен после входа.
- [`src/db/result/repository.test.ts`](../src/db/result/repository.test.ts) — статический тест приватности репозитория.

### Принятые решения
- Советы берутся из библиотеки `Practice`; LLM, `Recommendation` и обратная связь «Полезно / Не очень» — задача 12.
- Показывается только последний отправленный цикл; история результатов — позже.
- Блок помощи включается только при личном красном цвете. Красное отдельное направление получает текстовую интерпретацию.
- Контакты: `112` и федеральная психологическая служба с пометкой `needsVerification`; номера и формулировки требуют юридической и клинической проверки до пилота.
- Баллы, ответы и персональные данные в логи не пишутся.

### Критерии приёмки
- [x] `/result` показывает личный цвет с текстовым названием зоны.
- [x] Видны три направления с баллами и интерпретациями; у руководителя — два.
- [x] «Я и руководитель» не влияет на личный цвет.
- [x] Показаны 2–3 конкретных совета из библиотеки практик.
- [x] При красной зоне виден блок контактов помощи.
- [x] Нет отправок — понятное пустое состояние со ссылкой на опрос.
- [x] Результат читает только свои данные, в логах нет баллов.
- [x] Unit и интеграционные тесты зелёные, 375px проверен.

### Проверено
- Unit: границы 2.49/2.5/3.49/3.5, отсутствие подходящей строки, порядок и лимит советов, исключение неактивных, DTO без лишних полей, личный цвет без `LEADER`.
- Интеграционные: результат только по `SUBMITTED`, последний цикл, у руководителя нет `LEADER`, красная зона включает помощь, `NO_RESULT` без отправок и без участия, свои `Score` не смешиваются с чужими, в логах нет вывода.
- `typecheck`, `lint`, `test`, интеграционные тесты под `RUN_DB_TESTS=1` и healthcheck — зелёные.

## 7. Задача 12 — сделано (LLM-рекомендации и шаги руководителю)

**Требования:** ФТ-13, ФТ-14; частично ФТ-07, ФТ-17, Р-3, Р-4.

### Что реализовано
- [`src/core/llm/`](../src/core/llm/) — чистый домен: `types.ts` (интерфейс `LlmProvider`, константа `PROMPT_VERSION`, лимиты 2–3 и 3), `request.ts` (сборка запроса только из whitelisted полей), `schema.ts` (zod-схема ответа и разбор JSON из markdown), `filter.ts` (пост-фильтр запретов), `fallback.ts` (фолбэк через [`selectAdvice`](../src/core/result/result.ts)).
- [`src/server/llm/prompts/`](../src/server/llm/prompts/) — версионированный системный промпт v1 с запретами из ТЗ и реестр версий.
- [`src/server/llm/`](../src/server/llm/) — `FakeProvider`, HTTP-адаптер за интерфейсом (`yandex`/`gigachat` через OpenAI-совместимый эндпоинт), фабрика по env, таймаут из `LLM_TIMEOUT_MS`, `hash.ts`.
- [`src/db/recommendation/`](../src/db/recommendation/) — запись и чтение `Recommendation`, запись `feedback` с проверкой владельца, `LlmLog` без идентификаторов, очистка TTL 30 дней.
- [`src/db/leader-step/`](../src/db/leader-step/) — хранение `LeaderStep` по циклу.
- [`src/server/llm/service.ts`](../src/server/llm/service.ts) — идемпотентный `ensureRecommendationsForSubmission`; [`src/server/llm/leader-steps.ts`](../src/server/llm/leader-steps.ts) — `ensureLeaderStepsForCycle` при 4+.
- Интеграция: [`submitSurvey`](../src/server/survey/service.ts) генерирует советы после коммита; [`getPersonalResult`](../src/server/result/service.ts) читает и до-генерирует их; экран [`/result`](../src/app/%28employee%29/result/page.tsx) показывает советы с оценкой; Server Action [`setRecommendationFeedbackAction`](../src/server/result/actions.ts).
- Leader-safe DTO [`buildLeaderStepsView`](../src/core/access/leader-view.ts) без ПДн для задачи 13.

### Принятые решения
- Генерация синхронная при отправке (после коммита) плюс ленивая идемпотентная до-генерация при открытии результата; pg-boss — задача 17.
- Провайдер по умолчанию `FakeProvider`; реальный адаптер включается через env; ключ только в env.
- `LlmLog` хранит обезличенный валидированный ответ, `promptVersion` и `requestHash`; TTL 30 дней.
- Шаги руководителю генерируются и хранятся в задаче 12, UI и отметки «сделал» — в задаче 13.
- Оценка «Полезно / Не очень» — на каждую `Recommendation` отдельно.
- Новых миграций нет: модели `Recommendation`, `LeaderStep`, `LlmLog` уже были в схеме.

### Критерии приёмки
- [x] `LlmProvider` за интерфейсом, `FakeProvider` для тестов, реальный адаптер по env.
- [x] Системный промпт версионирован, изменения только с повышением версии.
- [x] Ответ модели проходит zod-схему и пост-фильтр запретов.
- [x] 2–3 рекомендации сохраняются с `practiceId`, `model`, `promptVersion`.
- [x] При ошибке, таймауте или невалидном JSON пользователь видит фолбэк из практик.
- [x] `LlmLog` без идентификаторов, TTL 30 дней.
- [x] «Полезно / Не очень» сохраняется в `Recommendation.feedback`.
- [x] 3 шага руководителю генерируются при 4+ и не содержат ПДн.
- [x] Unit (138) и интеграционные (18) тесты зелёные, ПДн в логах нет.

### Проверено
- Unit: схема, разбор markdown, пост-фильтр (диагнозы, лекарства, обещания, поиск автора, санкции), фолбэк, порядок практик, отсутствие ПДн в запросе; статические тесты приватности репозиториев.
- Интеграционные: запись 2–3 рекомендаций, фолбэк при сбое и невалидном JSON, пост-фильтр запрещённого текста, оценка только своей рекомендации, 3 шага при 4+ и 0 при меньшем числе, журнал без идентификаторов и очистка по TTL.

## 8. Задача 13 — сделано (кабинет руководителя)

**Требования:** ФТ-07, ФТ-14, ФТ-17, ФТ-18, ФТ-19; истории Р-2, Р-4, Р-5, частично Р-3.

### Что реализовано
- [`src/db/leader/repository.ts`](../src/db/leader/repository.ts) — чтение кабинета: активный/последний цикл, участники с баллами под псевдонимами (`Submission → Alias`, без `Membership → User`), `LeaderRating` по `LEADER`, шаг с командой цикла, запись `doneAt` и `feedback`. Значения ответов не читаются — только направления для взвешивания. Тест приватности [`repository.test.ts`](../src/db/leader/repository.test.ts).
- [`src/core/leader/`](../src/core/leader/) — чистый домен: [`buildLeaderDashboardView`](../src/core/leader/view.ts) (светофор через [`aggregateTeam`](../src/core/scoring/scoring.ts:145), alias-цвета, средняя оценка, шаги, своё состояние), `buildLeaderRatingView` (только среднее при 4+), `buildLeaderOwnStateView`. Тексты — [`src/content/leader.ts`](../src/content/leader.ts).
- [`src/server/leader/service.ts`](../src/server/leader/service.ts) — `getLeaderDashboard(userId)` с проверкой `view:team_traffic`, выбором цикла, сборкой DTO и ленивой [`ensureLeaderStepsForCycle`](../src/server/llm/leader-steps.ts:61); `toggleLeaderStepDone`, `setLeaderStepFeedback` с проверкой владельца шага.
- [`src/server/leader/actions.ts`](../src/server/leader/actions.ts) — Server Actions `toggleLeaderStepDoneAction` и `setLeaderStepFeedbackAction` с zod.
- [`src/app/leader/page.tsx`](../src/app/leader/page.tsx) — экраны 7–9: светофор, alias-цвета при 4+, слабое направление, число ответивших, средняя оценка, три шага с отметками, своё состояние; mobile-first 375px, статус словом.
- Навигация из [`/team`](../src/app/team/page.tsx) и [`/profile`](../src/app/profile/page.tsx); не-руководитель редиректится из `/leader`.

### Принятые решения
- Один маршрут `/leader` с секциями экранов 7–9.
- Цвет команды и alias-цвета — из баллов участников через `aggregateTeam`; `LeaderRating` (направление `LEADER`) — только для средней оценки руководителя.
- Отметки шагов идемпотентны: «сделал» переключается, «полезно / не очень» меняется и снимается.
- Своё состояние — секция с кратким цветом и ссылкой на `/result`, без блока «Я и руководитель».
- Ленивая до-генерация шагов при открытии кабинета, если ответивших 4+ и шагов нет.

### Критерии приёмки
- [x] Руководитель видит цвет команды, слабое направление и число ответивших.
- [x] Alias-цвета показываются только при 4+, иначе «недостаточно ответов».
- [x] Результат руководителя не входит в цвет команды и число ответивших.
- [x] Средняя оценка руководителя показывается только средним при 4+, без разбивки.
- [x] Три шага видны, отметки «сделал» и «полезно/нет» сохраняются.
- [x] Своё состояние без блока «Я и руководитель».
- [x] В DTO и логах нет `userId`, `email`, псевдонимов-связок и ответов.
- [x] Unit (159) и интеграционные (23) тесты зелёные, ПДн в логах нет.

### Проверено
- Unit: порог 3→нет цветов/4→цвета, исключение `isLeaderSelf`, `weakestDirection`, рейтинг только средним, своё состояние без `LEADER`; статический тест приватности репозитория.
- Интеграционные: при 4 — светофор, alias-цвета и средняя оценка; при 3 — `INSUFFICIENT_DATA` без шагов; руководитель не входит в агрегат; сохранение `doneAt` и `feedback`; отказ на чужой шаг; нет ПДн в DTO и сотрудник не получает кабинет.

## 9. Деплой на ВМ (сделано)

- [`Dockerfile`](../Dockerfile) — multi-stage (deps → builder с `prisma generate` → runner), рантайм `next start`; [`/.dockerignore`](../.dockerignore).
- [`docker-compose.prod.yml`](../docker-compose.prod.yml) — приложение + PostgreSQL; TLS обеспечивает внешний Caddy (сеть `edge`, `zabota-app:3000`); [`deploy/Caddyfile`](../deploy/Caddyfile) — фрагмент для него, [`deploy/app-entrypoint.sh`](../deploy/app-entrypoint.sh) (миграции + seed по `RUN_SEED`).
- [`.env.production.example`](../.env.production.example) — шаблон продакшен-окружения.
- Отправитель почты в [`src/server/auth/email.ts`](../src/server/auth/email.ts): RuSender HTTP API (`RuSenderApiEmailSender`, `POST /v1/public/emails`) и SMTP-релей (nodemailer); в production без `RUSENDER_API_KEY`/`SMTP_HOST` — явная ошибка.
- [`next.config.ts`](../next.config.ts) — `serverExternalPackages: ["nodemailer"]`.
- Раздел «Деплой на ВМ» в [`README.md`](../README.md).

Проверено: `typecheck`, `lint`, `test`, сборка образа и smoke `/api/health` под docker compose.

За рамками (задача 17): worker/cron, бэкапы по расписанию, мониторинг.

## 10. Задача 14 — сделано (сигнал «нужна помощь»)

**Требования:** ФТ-20, Р-6, С-6; частично ФТ-15 (контакты при красном — уже есть); частично С-8 (доставка — задача 15).

### Что реализовано
- Миграция [`20261207001500_help_signal_display_name`](../prisma/migrations/20261207001500_help_signal_display_name/migration.sql) — `HelpSignal.displayName String?` и частичный уникальный индекс `HelpSignal_membershipId_active_key` (один `NEW` на участника).
- [`src/db/help-signal/repository.ts`](../src/db/help-signal/repository.ts) — создание, обновление активного, чтение для сотрудника и руководителя, acknowledge; без join `Membership → User`. Тест приватности [`repository.test.ts`](../src/db/help-signal/repository.test.ts).
- [`src/core/help-signal/`](../src/core/help-signal/) — поводы (стабильные коды), DTO сотрудника и руководителя; имя через [`buildHelpSignalView`](../src/core/access/leader-view.ts:85).
- [`src/content/help-signal.ts`](../src/content/help-signal.ts) — подписи поводов, тексты экрана 5, сценарий первого разговора.
- [`src/server/help-signal/service.ts`](../src/server/help-signal/service.ts) — `sendHelpSignal`, `getMyHelpSignal`, `getLeaderHelpSignals`, `acknowledgeHelpSignal`; права через `policy`, активное согласие, идемпотентность.
- [`src/server/help-signal/actions.ts`](../src/server/help-signal/actions.ts) — отправка и подтверждение с zod и проверкой владельца.
- UI: экран [`/help`](../src/app/%28employee%29/help/page.tsx) с формой, кнопка «Нужна помощь» на [`/result`](../src/components/result/result-view.tsx), секция сигналов со сценарием в [`/leader`](../src/app/leader/page.tsx).

### Принятые решения
- Имя — колонка `displayName`, вводит сам сотрудник и только при `withName`; иначе хранится `null`.
- Идемпотентность: один активный (`NEW`) сигнал на участника; повтор обновляет; после `ACKNOWLEDGED` создаётся новый.
- Поводы — фиксированный список кодов; свободный текст не хранится.
- Сигналы руководителю — секция в `/leader`; доставка уведомлений — задача 15.
- Сигнал отправляет только `MEMBER`; руководитель сигнал не отправляет.

### Критерии приёмки
- [x] Сотрудник отправляет сигнал с выбором «псевдоним / имя» и коротким поводом.
- [x] Руководитель видит сигнал под псевдонимом; имя — только при `withName`.
- [x] Руководитель видит сценарий первого разговора и может отметить «принял к работе».
- [x] Кнопка «Нужна помощь» на `/result` ведёт на `/help`.
- [x] Повторная отправка идемпотентна; чужие сигналы недоступны.
- [x] В DTO и логах нет `userId`, `email`, `membershipId` и ответов.
- [x] Unit (170) и интеграционные (30) тесты зелёные, ПДн в логах нет.

### Проверено
- Unit: поводы и подписи, имя только при `withName`, leader-DTO без ПДн; статический тест приватности репозитория.
- Интеграционные: создание, имя только при `withName`, идемпотентность, acknowledge только своей команды, чужой сигнал недоступен, каскад при отзыве согласия, нет ПДн в leader-DTO.

## 10.1. Задача 15 — сделано (уведомления Email и Telegram)

**Требования:** ФТ-21, С-8; частично Р-3; НФТ (отключаемость, без баллов и ответов).

### Что реализовано
- Миграции [`20261207173000_notifications_dedupe_telegram_link`](../prisma/migrations/20261207173000_notifications_dedupe_telegram_link/migration.sql) и [`20261207173500_notification_dedupe_channel`](../prisma/migrations/20261207173500_notification_dedupe_channel/migration.sql): `Notification.dedupeKey`, уникальный индекс `(userId, type, channel, dedupeKey)`, `NotificationPreference.telegramLinkCode` и `telegramLinkCodeExpiresAt`.
- [`src/core/notifications/`](../src/core/notifications/) — чистый домен: типы, `isReminderDue` (через 2 дня), `shouldNotifyColor` (жёлтый/красный), ключи дедупа, `selectEnabledChannels`, `buildSafePayload`.
- [`src/content/notifications.ts`](../src/content/notifications.ts) — тексты из design_rules (раздел 9).
- [`src/server/notifications/`](../src/server/notifications/) — интерфейс `NotificationChannel`, email через `getEmailSender()`, Telegram Bot API, console-фолбэк, фабрика; [`service.ts`](../src/server/notifications/service.ts) с `notifySurveyNew`, `notifySurveyReminder`, `notifyColorChanged`, `notifyHelpSignal`, настройками и привязкой Telegram; [`tick.ts`](../src/server/notifications/tick.ts).
- [`src/db/notification/`](../src/db/notification/) — репозиторий (заявка → отправка → `sentAt`, дедуп, настройки, код привязки) и получатели.
- Триггеры: [`startCycle`](../src/server/survey/service.ts), [`sendHelpSignal`](../src/server/help-signal/service.ts), оппортунистический тик в [`getLeaderDashboard`](../src/server/leader/service.ts) и `GET /api/cron/notifications` (`CRON_SECRET`).
- UI: секция «Уведомления» в [`/profile`](../src/app/profile/page.tsx), Server Actions, webhook [`/api/telegram/webhook`](../src/app/api/telegram/webhook/route.ts).

### Принятые решения
- Запуск напоминаний и смены цвета — оппортунистически + защищённый cron-эндпоинт; worker — задача 17.
- Привязка Telegram — deep-link и webhook с одноразовым кодом (TTL 15 минут).
- Каналы по умолчанию: email включён, telegram выключен до привязки.
- Дедуп — `dedupeKey` на канал с уникальным индексом (защита от гонок через «заявку»).
- Смена цвета — только переход в жёлтый/красный, раз за цикл.
- Общего выключателя нет: оба канала выключены = уведомления отключены.

### Критерии приёмки
- [x] Новый опрос → активным участникам с согласием по включённым каналам.
- [x] Напоминание через 2 дня — один раз и только не отправившим.
- [x] Смена цвета на жёлтый/красный → руководителю, раз за цикл.
- [x] Сигнал «нужна помощь» → руководителю.
- [x] В `/profile` можно отключить каналы и привязать Telegram.
- [x] В сообщениях и логах нет баллов, ответов и имён.
- [x] Unit (203) и интеграционные (39) тесты зелёные, ПДн в логах нет.

### Проверено
- Unit: границы напоминания, только жёлтый/красный, ключи дедупа, выбор каналов, безопасный payload, тексты, Telegram-канал (URL/тело/без ПДн), email-канал.
- Интеграционные: доставка новому опросу, дедуп, уважение настроек, напоминание только не ответившим, смена цвета раз за цикл, сигнал руководителю, привязка Telegram (код/срок/отвязка), настройки, каскад отзыва согласия.

## 10.2. Задача 16 — сделано (психологические тесты и дизайн)

**Требования:** С-10, С-12, Р-8, Р-9; ФТ-09, ФТ-24, ФТ-25, ФТ-26; раздел «Методики»; НФТ (приватность, без ПДн в LLM и логах).

### Что реализовано
- Домен: [`scoring.ts`](../src/core/instruments/scoring.ts) (обратные ключи, MEAN/SUM, нормализация, бэнды), [`view.ts`](../src/core/instruments/view.ts), [`leader-view.ts`](../src/core/instruments/leader-view.ts), [`rules.ts`](../src/core/instruments/rules.ts).
- Контент: [`src/content/instruments/`](../src/content/instruments/) — вопросы и интерпретации Big Five (IPIP-20), климат (выгорание/справедливость/сплочённость), стиль управления (задача/люди/ограничения), карьерные практики; пометка «нужно подтверждение психолога».
- Данные: [`src/db/instrument/repository.ts`](../src/db/instrument/repository.ts), [`leader-repository.ts`](../src/db/instrument/leader-repository.ts), [`recommendation-repository.ts`](../src/db/instrument/recommendation-repository.ts), seed [`src/db/instrument/seed.ts`](../src/db/instrument/seed.ts).
- Сервисы: [`src/server/instruments/service.ts`](../src/server/instruments/service.ts) (каталог, прохождение, завершение, результат, шаринг, карта ролей), [`advice.ts`](../src/server/instruments/advice.ts) (LLM v2 + фолбэк), Server Actions.
- Экраны: [`/tests`](../src/app/%28employee%29/tests/page.tsx), прохождение и результат; секция карты ролей в [`/leader`](../src/app/leader/page.tsx).
- LLM v2: [`system-v2.ts`](../src/server/llm/prompts/system-v2.ts), `PROMPT_VERSION = "v2"`, вход «профиль осей × цвет команды».
- Миграция [`20261207200000_instrument_recommendations`](../prisma/migrations/20261207200000_instrument_recommendations/migration.sql) — модель `InstrumentRecommendation`.
- Каскад: отзыв согласия и удаление аккаунта удаляют `InstrumentAttempt`, `InstrumentAnswer`, `InstrumentScore`, `InstrumentShare`.

### Принятые решения
- Big Five — короткая форма IPIP-20 (4 пункта на фактор); версия `v1`, IPIP-50 при необходимости — отдельной версией.
- Результат теста по умолчанию только у автора; открытие руководителю — только для `SELF_OR_SHARED` и по явному переключателю.
- Карта ролей команды — только по открытым профилям при 4+; под псевдонимами, без join к `User`.
- Карьерные советы — библиотека-первая: LLM выбирает из практик, при сбое — фолбэк из библиотеки.
- Климат — периодические тесты (месяц по умолчанию); запуск вручную, расписание/worker — задача 17.
- Тексты интерпретаций помечены как требующие проверки психолога.

### Проверено
- Unit: скоринг (границы, обратные ключи, MEAN/SUM), карта ролей (порог 4+, tie-break, без имён), целостность контента, ядро советов (запрос/схема/фильтр/фолбэк), приватность leader-репозитория.
- Интеграционные: каталог, отказ без согласия, прохождение и результат Big Five, запрет неполного теста, `leaderOnly`, шаринг (в т.ч. запрет для SELF), чужая попытка, карьерные советы и фолбэк, карта ролей при 4+, каскад при отзыве согласия.

## 10.3. Задача 17 — сделано (дизайн-проход 2: бренд-графика)

### Что реализовано
- **Графика.** Из листа иконок нарезаны 64 ассета в [`public/brand/`](../public/brand/): аватары-животные (12), иконки природы/космоса/UI, волны, иллюстрации пустых состояний; фон шахматки убран, белые заливки сохранены, канвас выровнен в квадрат. Логотип — [`public/brand/logo.png`](../public/brand/logo.png).
- **Компоненты.** [`brand-image.tsx`](../src/components/brand/brand-image.tsx) (`BrandAnimal`, `BrandIcon`, `BrandIllustration`), [`app-header.tsx`](../src/components/brand/app-header.tsx) (общий хедер), переписанные [`logo.tsx`](../src/components/brand/logo.tsx) (официальный знак) и [`brand-arcs.tsx`](../src/components/brand/brand-arcs.tsx) (жирные градиентные волны).
- **Хедер на каждой странице:** [`AppHeader`](../src/components/brand/app-header.tsx) подключён в корневом [`layout.tsx`](../src/app/layout.tsx); убраны дублирующие логотипы на `/` и входе.
- **Фон и масштаб:** [`globals.css`](../src/app/globals.css) — насыщеннее лаванда + радиальный градиент; по экранам увеличены контейнеры (`max-w-*`), заголовки (`text-4xl`) и вертикальные отступы.
- **Иллюстрации/иконки:** главная (полоса аватаров, иконки кнопок), каталог тестов (иконки CTA, пустое состояние), помощь (иконка на кнопке), вход (иконки), общий плейсхолдер.
- **Промпт генерации графики:** [`refer/image-prompts.md`](../refer/image-prompts.md); правила — раздел 11 в [`refer/design_rules.md`](../refer/design_rules.md).

### Принятые решения
- Логотип рендерится изображением (фирменный рисунок надписи), размер задаётся высотой; круговой знак остаётся для favicon/аватара.
- Фон — насыщеннее брендбуковского `#F8F7FC` (осознанное отклонение для «наполненности»), контраст AA сохранён.
- Отдельная задача «постоянный вход» вынесена в промпт [`NEXT-SESSION-TASK-AUTH.md`](NEXT-SESSION-TASK-AUTH.md).

### Проверено
- `typecheck`, `lint`, unit-тесты (241) — зелёные; SSR проверен по разметке (логотип и ассеты присутствуют на всех страницах).
- Встроенный headless-скриншотер в окружении даёт артефакт (зелёные полосы) — визуальный прогон нужно повторить в реальном браузере.

## 10.4. Задача 17 — визуальный проход 2 (сделано)

### Что реализовано
- **Дуги-мазки.** [`BrandArcs`](../src/components/brand/brand-arcs.tsx) перерисован как «кистевые» мазки-заливки (замкнутые контуры, сужающиеся к концам), градиент синий → фиолетовый → оранжевый, оранжевые точки изменений; `viewBox 0 0 1200 640`, `preserveAspectRatio="xMidYMid meet"` (без обрезки), `idPrefix` изолирует id градиентов.
- **Фон и модульные формы.** Новый [`brand-backdrop.tsx`](../src/components/brand/brand-backdrop.tsx): `BrandBackdrop` (aria-hidden, pointer-events-none, `absolute inset-0 overflow-hidden rounded-[inherit]`), `BrandShapes` (мягкие формы, кольцо, пунктир, точки) и `BrandMotifs` (узоры природа/космос). `overflow-hidden` — на декоративном слое, `main` больше не режет графику.
- **Человекоцентричные иллюстрации.** Новый [`human-illustration.tsx`](../src/components/brand/human-illustration.tsx) — `HumanScene` (welcome/survey/support/team), единый плоский стиль в палитре бренда.
- **Главная.** Убраны нижняя лента иконок и панель 6 животных; 4 карточки возможностей переделаны в компактную сетку; добавлены продающие описания, блок «как это работает» и CTA-баннер; фоновые узоры и дуги — через `BrandBackdrop`.
- **Масштаб.** Иконки/аватары увеличены (навигация 18→22, «Выйти» 18→20, CTA 22→24, фичи 40→56, списки 28→44, участник команды 56 в блоке 64, профиль 32→48, карта ролей 28→44, иллюстрации 150→180); дефолты `BrandIcon/BrandAvatar/BrandAnimal/BrandIllustration` 28/48/64/180. Тач-цели ≥44px.
- **Команда.** [`team/page.tsx`](../src/app/team/page.tsx) — участники как крупные блоки-карточки (аватар, псевдоним, статус-пилюля); только псевдоним и статус, без ПДн.
- **Внутренние страницы.** `BrandBackdrop` и `HumanScene` подключены на входе, опросе, результате, помощи, тестах, согласии, профиле, команде, кабинете руководителя; секции с `.animate-rise`.
- **Документация.** Раздел 11 [`refer/design_rules.md`](../refer/design_rules.md) и [`refer/image-prompts.md`](../refer/image-prompts.md) обновлены.

### Проверено
- `typecheck`, `lint` — зелёные. Визуальный прогон 375px/десктоп — в реальном браузере.
- Логика, домен `src/core/*`, репозитории `src/db/*`, сервисы `src/server/*`, Server Actions, схема Prisma и тесты логики не менялись; приватность и доступ не затронуты.

## 10.5. Задача A — сделано (разделение ролей, опросники, диагностика, рекомендации)

**Требования:** раздел «Методики»; С-10, С-12, Р-8, Р-9; ФТ-09, ФТ-24, ФТ-25, ФТ-26; НФТ (приватность, без ПДн в LLM и логах).

### A1. Разделение аккаунта сотрудник / руководитель
- Роль берётся из `Membership.role` (`LEADER`/`MEMBER`), отдельного типа аккаунта нет; роль контекстна — один человек в разных командах может быть в разных ролях.
- Каталог методик фильтруется по роли: [`instrumentsForRole`](../src/core/instruments/catalog.ts:139) — сотрудник не видит `leaderOnly`-методики, руководитель видит все.
- Разные диагностические секции: сотруднику — `/tests`, `/result`, личные рекомендации; руководителю — `/leader` со светофором, своим состоянием, профилем команды, командными ролями и рекомендациями.
- Разные наборы рекомендаций: категории `LEADER` и `MEMBER` в контенте ([`recommendation-categories.ts`](../src/content/instruments/recommendation-categories.ts)).

### A2. Опросники из `incoming/instruments/`
Реализованы как **адаптированные короткие формы** на шкале 1–5 с собственными формулировками (исходные методики используют другие шкалы/форсированный выбор; юридическая проверка — до пилота):
- Сотруднику: [`team-roles.ts`](../src/content/instruments/team-roles.ts) (командные роли, 8 осей), [`career-anchors.ts`](../src/content/instruments/career-anchors.ts) (карьерные ориентации, 8 осей), [`wellbeing.ts`](../src/content/instruments/wellbeing.ts) («ВР» — субъективное благополучие, 3 оси, периодический), [`burnout-mbi.ts`](../src/content/instruments/burnout-mbi.ts) (выгорание MBI, 3 оси, периодический).
- Только руководителю (`leaderOnly = true`): [`management-style.ts`](../src/content/instruments/management-style.ts) (стиль управления по самооценке, 3 оси), [`limits.ts`](../src/content/instruments/limits.ts) («свои ограничения», 6 осей).
- «ВР.pdf.pdf» по содержанию — исследование связи организационной справедливости, удовлетворённости трудом и субъективного благополучия; реализована методика «Шкала субъективного благополучия» как [`wellbeing.ts`](../src/content/instruments/wellbeing.ts).
- Каталог [`catalog.ts`](../src/core/instruments/catalog.ts) дополнен дескрипторами; контент зарегистрирован в [`INSTRUMENT_CONTENT`](../src/content/instruments/index.ts); seed [`seed.ts`](../src/db/instrument/seed.ts) наполняет каталог.
- Миграция [`20261208000000_instrument_kinds`](../prisma/migrations/20261208000000_instrument_kinds/migration.sql) расширяет `enum InstrumentKind` (`TEAM_ROLES`, `CAREER_ANCHORS`, `WELLBEING`, `BURNOUT`, `LIMITS`).
- Библиотека практик [`advice.ts`](../src/content/instruments/advice.ts) дополнена советами под новые оси (фолбэк карьерных советов работает для всех методик).

### A3. Диагностика руководителя (`/leader`)
1. Светофор команды — сохранён.
2. Состояние руководителя (`ownState`) — сохранено.
3. Психологический профиль команды — [`buildTeamProfileView`](../src/core/instruments/leader-view.ts) агрегирует открытые профили Big Five (средние по осям) при 2+; без имён.
4. Опросник командных ролей — агрегат по Белбину (8 ролей) по открытым профилям при 2+; под псевдонимами.
- Все агрегаты: только `submittedCount >= 2` (порог снижен, см. раздел 14), иначе `INSUFFICIENT_DATA` без разбивки; leader не получает `userId`/`email`/`membershipId` (read-модель [`leader-repository.ts`](../src/db/instrument/leader-repository.ts) без join к `User`).

### A4. Рекомендации руководителю (5 категорий)
[`RECOMMENDATION_CATEGORIES`](../src/content/instruments/recommendation-categories.ts): «Как повысить светофор команды», «Как состыковать стиль руководства с профилем команды» (+ мотивация/компетентность), «Профилактика выгорания», «Вектор карьерного развития», «Эффективное командообразование».

### A5. Рекомендации сотруднику
Категории «Профилактика выгорания», «Как повысить уровень качества психологического состояния», «Карьерные советы: вектор развития», «Как улучшить атмосферу в команде». Показываются в [`MemberRecommendations`](../src/components/instruments/member-recommendations.tsx) на экране результата теста. Наполнение — библиотека практик первично; LLM остаётся источником карьерных советов методики с фолбэком.

### A6. Открытость аккаунта
- Bulk-переключатель «Открыть профиль руководителю» в [`/profile`](../src/app/profile/page.tsx) ([`AccountShareToggle`](../src/components/instruments/account-share-toggle.tsx)): открывает/закрывает сразу все методики с `visibility = SELF_OR_SHARED` через [`setAccountSharing`](../src/server/instruments/service.ts) → [`setSharesForInstruments`](../src/db/instrument/repository.ts).
- Схема не менялась: bulk-операция — upsert над существующей `InstrumentShare`.
- Per-instrument переключатели на экранах результатов сохранены и могут переопределять статус.
- В UI явно перечислено, что откроется, что останется закрытым и как закрыть.

### Принятые решения
- Роль — из `Membership.role`, без отдельного типа аккаунта.
- «Открытость аккаунта» = один bulk-переключатель над `SELF_OR_SHARED` + существующие per-instrument.
- Категории рекомендаций — фиксированный список в контенте, наполняется библиотекой/LLM.
- Адаптированные методики используют собственные формулировки; ключ командных ролей — `team-roles` (без имени автора в ключе), тексты помечены как требующие проверки психолога и юридической проверки.

### Проверено
- Unit (272): каталог по ролям, `SELF_OR_SHARED`, категории рекомендаций (5 для руководителя, ≥3 для сотрудника), агрегат профиля команды (порог 2+, без имён), карта ролей, целостность контента новых методик.
- Интеграционные (331 под `RUN_DB_TESTS=1`): каталог с фильтром по роли, `leaderOnly` для `management-style`/`leadership-limits`, прохождение `team-roles` (8 осей), bulk-открытие/закрытие аккаунта, профиль команды и командные роли скрыты при 1 и видны при 2, отказ сотруднику.
- `typecheck`, `lint`, `test` — зелёные; миграция применена (`prisma migrate deploy`).

### За рамками задачи A
- Визуальный редизайн главной, логотипы, хедер (задача B) не затрагивались.
- Атрибуция и лицензирование адаптированных методик (Белбин, Шейн, Маслач, Фетискин, Вудкок/Френсис) — юридическая проверка до пилота.
- Расписание периодических методик (worker/cron) — задача 17.

## 10.6. Задача B — сделано (дизайн: логотипы, главная, дуги/космос, хедер)

**Границы:** менялся только визуал — компоненты бренда, декоративные SVG, раскладка и стили экранов. Домен `src/core/*`, репозитории `src/db/*`, сервисы `src/server/*`, Server Actions, схема Prisma и тесты логики не трогались.

### Что реализовано
- **Логотипы.** Альтернативный знак-орбита скопирован в [`public/brand/logo-alt.png`](../public/brand/logo-alt.png) (531×311); добавлен компонент [`LogoAlt`](../src/components/brand/logo.tsx). На главной словесный знак заменён на альтернативный; основной [`Logo`](../src/components/brand/logo.tsx) остаётся **только в хедере, в одном экземпляре**.
- **Человекоцентричные иллюстрации удалены.** `HumanScene` убран со всех экранов (главная, вход, пустой опрос, пустой результат, помощь, пустая команда в профиле); файл `human-illustration.tsx` удалён. Вместо них — нейтральные брендовые иконки ([`BrandIcon`](../src/components/brand/brand-image.tsx)) и декор.
- **Главная.** Фон страницы — основной индиго (`bg-brand-indigo`), нижняя панель-CTA — лаванда (`bg-brand-lavender`). Убраны мелкие поясняющие блоки; остались массивные секции (герой, «что внутри», «как это работает», CTA), распределённые по всей ширине (`max-w-6xl`, сетки 4/3 колонки).
- **Дуги и космос.** [`BrandArcs`](../src/components/brand/brand-arcs.tsx) — ровно **три** крупных мазка; верхняя дуга заканчивается **спиралью с одним кольцом**; добавлены космические акценты. На главной фон украшен ассетами `public/brand/icons/space/` (planet, star, comet, moon, orbit, rocket, constellation) через `BrandMotifs`.
- **Хедер.** [`AppHeader`](../src/components/brand/app-header.tsx): на десктопе — одна строка (`sm:flex-nowrap`, логотип слева, вкладки, «Выйти» справа), на мобильном — логотип + «Выйти» в первой строке, навигация — отдельной прокручиваемой строкой. Иконки вдвое крупнее: вкладки 22 → 44 px ([`main-nav.tsx`](../src/components/brand/main-nav.tsx)), «Выйти» 20 → 40 px.

### Принятые решения
- Альтернативный логотип — только на главной, как «обложка»; основной знак — единственный в хедере на всех страницах.
- Главная стала тёмной (индиго) как «витрина», а CTA-панель — светлой лавандовой; внутренние экраны остаются светлыми.
- Человекоцентричные сцены удалены полностью (оценены как «корявые»); пустые состояния используют UI-иконки в цветных подложках.
- Декоративные слои — `aria-hidden` + `pointer-events-none`, градиенты только на крупной графике, анимации уважают `prefers-reduced-motion`.

### Проверено
- `typecheck`, `lint`, `test` (267) — зелёные; `/api/health` → `{"status":"ok"}`, `/` → 200.
- SSR-разметка главной содержит `logo-alt.png`, ассеты космоса, дуги и обе цветовые темы; консоль браузера без ошибок.
- Встроенный headless-скриншотер по-прежнему даёт артефакт (зелёные полосы) — визуальный прогон выполняется в реальном браузере.

## 11. Дальше по плану (кратко)

| № | Задача | Ключевые ФТ |
|---|---|---|
| 12 | LLM: библиотека практик, провайдер, промпт, zod-схема, фолбэк, журнал 30 дней — сделано | ФТ-13, ФТ-14 |
| 13 | Кабинет руководителя: светофор, alias-цвета при 4+, шаги, средняя оценка, своё состояние — сделано | ФТ-07, ФТ-14, ФТ-17, ФТ-18, ФТ-19 |
| 14 | Сигнал «нужна помощь»: псевдоним или имя, уведомление, сценарий разговора — сделано | ФТ-20, Р-6 |
| 15 | Уведомления: Email + Telegram, напоминание через 2 дня, настройки — сделано | ФТ-21, С-8 |
| 16 (продукт) | Психологические тесты: каталог, прохождение, результат, шаринг, карта ролей, LLM v2 — сделано | С-10, С-12, Р-8, Р-9, ФТ-09, ФТ-24, ФТ-25, ФТ-26 |
| 16 (техн.) | Безопасность и 152-ФЗ: ротация ключей, аудит без ПДн, rate limit, e2e-тесты утечек | НФТ |
| 17 | Деплой в РФ: TLS, worker, cron, бэкапы, мониторинг | — |
| 18 | Пилот: метрики 70%+, медиана 5 мин, «полезно» 60%+, интервью | — |

## 12. Технический долг

- Шрифты Manrope и Golos Text — self-hosted (`next/font/local`, вариативные TTF в `src/assets/fonts`). Сборка не обращается к Google Fonts — важно для ВМ без доступа к Google (иначе `next/font/google` падает с ETIMEDOUT).
- SMTP-канал: `ConsoleEmailSender` выводит код в лог; реальная отправка — в задаче 15.
- `favicon` отсутствует — добавить `src/app/icon.svg` с круговым знаком.
- `typedRoutes` отключён из-за динамических `redirect`.
- `package.json#prisma.seed` устарел в Prisma 7 — перейти на `prisma.config.ts`.
- Диагностические цвета и радиусы — рабочие предложения, проверить контраст и утвердить.
- Текст согласия и политики — черновик, нужна юридическая проверка до пилота.
- Пороги изменены осознанным решением (см. раздел 14): готовность команды — 2 принятых приглашения (`TEAM_READY_MIN_ACCEPTED`), агрегаты и цвета команды — 2+ ответивших (`DEFAULT_SCORING_CONFIG.minRespondents`). Инвариант «агрегаты только при 4+» заменён на «при 2+».
- Интеграционные тесты запускаются только с `RUN_DB_TESTS=1`; в CI без PostgreSQL пропускаются.
- Нет rate limit на принятие приглашения и выпуск ссылки; добавить в задаче 16.
- `IDENTITY_ENCRYPTION_KEY` в production обязателен; dev-фолбэк производного ключа нужно явно запретить в деплое.
- Набор псевдонимов нельзя сменить после создания команды — осознанное ограничение MVP.
- Нет worker/cron и pg-boss: истёкшие циклы закрываются оппортунистически, напоминания и смена цвета — оппортунистически + защищённый `GET /api/cron/notifications`; worker — задача 17.
- Частичный уникальный индекс активного цикла описан только в SQL-миграции. При `prisma migrate dev --create-only` не удалять `DROP INDEX "SurveyCycle_teamId_active_key"`.
- Нет rate limit на сохранение ответа и запуск цикла; добавить в задаче 16.
- Контакты помощи: номер федеральной психологической службы помечен `needsVerification`, нужна юридическая и клиническая проверка до пилота.
- История личных результатов и обратная связь «Полезно / Не очень» не входят в задачу 11; обратная связь появилась вместе с `Recommendation` в задаче 12.
- Реальный LLM-провайдер настроен локально через `.env` (aitunnel, `LLM_PROVIDER="qwen"`, модель deepseek), проверен живым запросом; в тестах принудительно `FakeProvider` (`vitest.config.ts`). До пилота проверить договор «без обучения на данных».
- Reasoning-модели: `LLM_REASONING_EFFORT="none"` и `LLM_MAX_TOKENS`, иначе «размышления» съедают лимит и `content` приходит пустым. Провайдер делает до 3 попыток при пустом ответе/сетевом сбое; таймаут — `LLM_TIMEOUT_MS`.
- Почта RuSender: HTTP API (`RUSENDER_API_KEY`) предпочтительнее SMTP-релея; в dev используется `ConsoleEmailSender`. До пилота проверить квоту и `keyId`.
- worker/cron и TTL-очистка журнала по расписанию — задача 17 (сейчас очистка оппортунистическая).
- Ленивая до-генерация шагов руководителя выполняется при открытии `/leader`; перенос в фон — задача 17.
- Уведомления (Email/Telegram) реализованы в задаче 15: доставка сигнала и смены цвета работают; смена цвета — при переходе в жёлтый/красный, раз за цикл. Telegram-токен и секреты webhook/cron — только в env.
- `HelpSignal.displayName` хранится в открытом виде; ат-rest шифрование имени и аудит — задача 16.
- Сигнал «нужна помощь» доступен только сотрудникам (`MEMBER`); руководитель его не отправляет.
- Частичный уникальный индекс `HelpSignal_membershipId_active_key` описан только в SQL-миграции. При `prisma migrate dev --create-only` не удалять `DROP INDEX`.
- Тесты требуют Node 20+ (vite 7): на Node 18 конфиг Vitest не загружается.
- Декоративные дуги-мазки и модульные формы — ручной SVG ([`brand-arcs.tsx`](../src/components/brand/brand-arcs.tsx), [`brand-backdrop.tsx`](../src/components/brand/brand-backdrop.tsx)); человекоцентричные иллюстрации удалены (задача B). При необходимости декор можно заменить на сгенерированные PNG по промптам из [`image-prompts.md`](../refer/image-prompts.md).
- Встроенный headless-скриншотер в окружении даёт артефакт (зелёные полосы) и не поддерживает ресайз — визуальный прогон делать в реальном браузере.

## 13. Правила, которые нельзя нарушать

1. Руководитель никогда не получает join `Membership → User`; только alias-проекции.
2. Агрегаты только при 2+ ответивших (осознанное снижение с 4, раздел 14), иначе `INSUFFICIENT_DATA`.
3. Блок «Я и руководитель» не входит в личный цвет.
4. Результат руководителя не входит в цвет команды.
5. Баллы считает сервер; LLM не видит ПДн и свободного текста.
6. ПДн и ответы не пишутся в логи.
7. LLM не видит ПДн: только направления, баллы, цвет и id практик; `LlmLog` хранится без идентификаторов, TTL 30 дней.

## 14. Исправление открытости профилей и порогов

Отдельная задача поверх задач 1–17 и задач A/B. Осознанное продуктовое решение заказчика: **порог агрегатов снижен с 4 до 2**, а **готовность команды поднята с 1 до 2** принятых приглашений. Дизайн главной, логотипы, дуги и хедер (задача B) не затрагивались; схема Prisma не менялась.

### P1. «Открытость профиля» стала осмысленной per-member
- Bulk-переключатель открывает только методики с завершённой попыткой (`findShareableInstrumentIdsWithCompletedAttempts`); незавершённый тест больше не создаёт «открыто, но пусто».
- Если завершённых методик нет, `AccountShareToggle` показывает подсказку «пройди тесты», а не молчаливый успех (`AccountSharingState.hasCompleted`).
- Добавлен раздел руководителя **«Открытые профили участников»**: `findSharedMemberProfiles` → `buildSharedMemberProfilesView` → `getLeaderSharedProfiles` → секция в `/leader`. Показываются только `share=true` + `COMPLETED`, под псевдонимом, оси/баллы/интерпретации. Порог к per-member виду не применяется — это добровольно открытый профиль, а не агрегат.

### P2. Пороги
- `DEFAULT_SCORING_CONFIG.minRespondents` снижен 4 → 2: единый порог для карты ролей, психологического профиля команды, командных ролей, а также светофора команды, средней оценки руководителя, alias-цветов и шагов LLM. Выбран общий порог 2 (не раздельные), чтобы не плодить разные правила.
- Готовность/запуск цикла — отдельная константа `TEAM_READY_MIN_ACCEPTED = 2`; `TEAM_MIN_MEMBERS = 1` оставлен для валидации размера команды (`isValidTeamSize`/`canAcceptMember`), чтобы не сломать границы 1–15.
- **Инвариант «агрегаты только при 4+» заменён на «при 2+»** — обновлены `refer/design_rules.md`, `plans/implementation-rules.md`, этот HANDOVER и все тесты (unit + интеграционные).

### P3. Руководитель не открывает профиль «руководителю»
- UI: `AccountShareToggle` и per-instrument `ShareToggle` показываются только сотруднику (`Membership.role === MEMBER`); руководителю — пояснение.
- Сервер: role-guard через `getActorContext` в `setInstrumentShare`/`setAccountSharing` → `NOT_APPLICABLE`; share не пишется. `getInstrumentResult` возвращает `shareable = false` для руководителя.

### P4. Приватность per-member вида
- Только `Alias.label`/`emoji`, без `userId`/`email`/`membershipId`; фильтр `role: "MEMBER"` исключает руководителя; без join к `User`.
- Доступ — только руководителю своей команды (`view:team_roles`); сотрудник и чужая команда получают `FORBIDDEN`.

### Проверено
- Unit (272) и интеграционные (331 под `RUN_DB_TESTS=1`) — зелёные; `typecheck`, `lint` — зелёные.
- Новые интеграционные сценарии: открытие профиля → виден руководителю, закрытие → исчезает; руководитель не шарит; чужая команда не видит; агрегаты при 2.

### За рамками
- Визуальный редизайн (задача B) и схема Prisma не затрагивались.
- Снижение порога до 2 ослабляет приватность агрегатов по опросу (светофор/оценка/цвета) — принято осознанно по запросу заказчика; при пилоте сверить с психологом.

## 15. Исправление видимости команды и открытых профилей

Отдельная задача поверх задач 1–17 и A/B. Исправлены пять связанных дефектов, обнаруженных после снижения порогов до 2 и добавления раздела «Открытые профили участников». Схема Prisma не менялась; дизайн главной, логотипы, дуги и хедер (задача B) не затрагивались.

### P1. Секции методик видны без активного цикла опроса
- Причина: в [`leader/page.tsx`](../src/app/leader/page.tsx) при `dashboard === null` был ранний `return`, и секции «Открытые профили участников», карта ролей, профиль команды и командные роли не рендерились. Прохождение тестов и открытие профиля от цикла опроса не зависят.
- Исправление: секции вынесены в общий блок `InstrumentSections` и рендерятся и в ветке с циклом, и в ветке «нет активного цикла». Данные методик уже грузились в `Promise.all` до ветвления — добавлен только рендер.
- [`findSharedMemberProfiles`](../src/db/instrument/leader-repository.ts) проверен: фильтры `role: MEMBER`, `sharedWithLeader=true`, `SELF_OR_SHARED`, `COMPLETED` + `Alias` корректны; bulk/per-instrument share пишутся только по завершённым методикам. Причина была только в UI.

### P2. Счётчик «Отправили X из Y» учитывает новых участников
- Причина: [`findLeaderCycleSummary`](../src/db/survey/repository.ts) считал только существующие `Submission`. Анкеты создавались на старте для тогдашних участников; присоединившийся позже получал анкету лениво только при открытии опроса — счётчик «застревал».
- Исправление: новая [`ensureCycleSubmissions`](../src/server/survey/service.ts) массово и идемпотентно (`skipDuplicates` по `cycleId+membershipId`) до-создаёт анкеты всем текущим `ACTIVE`-участникам с псевдонимом; вызывается в `getLeaderCycleSummary` перед подсчётом, пока цикл открыт.
- **Решение по счётчику (зафиксировано):** показываются **все участники, включая руководителя**, с подписью «(включая руководителя)» на [`/team`](../src/app/team/page.tsx). Руководитель тоже проходит 8 вопросов, поэтому логично учитывать его в «X из Y». Готовность к запуску (`TEAM_READY_MIN_ACCEPTED = 2`) при этом считает только сотрудников.

### P3. Светофор готов при 2 сотрудниках
- [`aggregateTeam`](../src/core/scoring/scoring.ts) и [`buildLeaderDashboardView`](../src/core/leader/view.ts) исключают `isLeaderSelf`; порог `DEFAULT_SCORING_CONFIG.minRespondents = 2`. Проверено unit-тестами: 2 сотрудника → `OK`, 1 сотрудник (+ руководитель) → `INSUFFICIENT_DATA`.
- Связка с P2: без до-создания анкет новый сотрудник не попадал в число ответивших, и светофор ошибочно показывал «недостаточно».
- Пользовательские тексты и документы приведены к порогу 2: [`LEADER_TEXTS`](../src/content/leader.ts), матрица «Кто что видит» ([`visibility.ts`](../src/content/visibility.ts), [`visibility-matrix.tsx`](../src/components/visibility-matrix.tsx)), согласие ([`consent.ts`](../src/content/consent.ts)) и политика ([`privacy/page.tsx`](../src/app/privacy/page.tsx)). Раньше код уже использовал `minRespondents = 2`, но подписи обещали «минимум 4 человека».

### P4. Вкладка «Команда» показывает руководителя
- Причина: [`findLeaderTeamOverview`](../src/db/team/leader-repository.ts) выбирал `memberships.where role: "MEMBER"` — руководитель в список не попадал.
- Исправление: фильтр убран, добавлено поле `role` в [`LeaderTeamMemberView`](../src/core/team/types.ts); в списке — бейдж «Руководитель». Размер команды (`activeMembers`) считается с руководителем. **Готовность** (`acceptedMembers`) и светофор по-прежнему считают только `MEMBER` — иначе порог закрывался бы при 1 сотруднике.
- Приватность сохранена: только псевдоним (+ emoji), роль и статус, без `userId`/`email`/`membershipId`.

### P5. Сотрудник видит состав команды под псевдонимами
- Осознанное продуктовое решение: сотруднику доступна урезанная read-модель команды — название, размер и состав под псевдонимами (роль + статус), **без диагностики** (цветов, баллов, светофора, ответов) и без готовности/приглашений/настроек.
- Реализовано: тип [`MemberTeamRosterView`](../src/core/team/types.ts), репозиторий [`findMemberTeamRoster`](../src/db/team/member-repository.ts) (только `Alias`, без join `Membership → User`), сервис [`getMemberTeamRoster`](../src/server/team/service.ts). На [`/team`](../src/app/team/page.tsx): если пользователь не владелец, но состоит в команде — рендерится `MemberTeamRoster`; иначе — редирект на `/team/new`. Чужая команда недоступна: чтение начинается с собственного `ACTIVE`-членства.

### Проверено
- `typecheck`, `lint` — зелёные.
- Unit (277): граница светофора «1 сотрудник + руководитель → INSUFFICIENT_DATA» / «2 сотрудника → OK»; статические тесты приватности [`member-repository`](../src/db/team/member-repository.test.ts) и состава leader-репозитория (руководитель включён, `acceptedMembers` — только `MEMBER`).
- Интеграционные (338 под `RUN_DB_TESTS=1`): открытые профили при отсутствии активного цикла; счётчик после присоединения сотрудника после старта (3 → 4, все отправили → 4 из 4); список команды с руководителем и `acceptedMembers = 4`; состав для сотрудника без ПДн и диагностики; чужая команда недоступна.
- Маршруты `/leader`, `/team`, `/team/new`, `/profile` компилируются в dev-сервере (307 → вход); `/api/health` → `{"status":"ok"}`.

### За рамками
- Визуальный редизайн, логотипы, дуги, хедер (задача B) не затрагивались; схема Prisma не менялась.
- Полный визуальный прогон авторизованных экранов на 375px — вручную в реальном браузере (встроенный headless-скриншотер даёт артефакт, см. раздел 12).
- Права/rate limit на чтение состава, аудит доступа к составу — задача 16.
- Видимость состава коллег для сотрудника — осознанное расширение; при пилоте сверить с психологом и юристом.

## 16. Выход сотрудника из команды

Отдельная задача поверх задач 1–17 и A/B. Позволяет сотруднику покинуть команду, чтобы вступить в новую. Схема Prisma не менялась.

### Причина
[`getActorContext`](../src/server/auth/actor.ts) берёт **самую раннюю** `ACTIVE`-участность, поэтому при вступлении в новую команду контекст оставался на старой — переключиться было нельзя. Не было и способа выйти.

### Что сделано
- [`leaveTeam`](../src/server/team/service.ts) — выход только для `MEMBER` (руководитель владеет командой и получает `LEADER_CANNOT_LEAVE`). В одной транзакции: удаляются `AliasAssignment` (псевдоним освобождается, участник исчезает из состава и открытых профилей) и его `HelpSignal`, участие помечается `REVOKED`, пересчитывается `LeaderRating`, пишется аудит `team.member_left`. Ответы и личные результаты не удаляются.
- [`acceptInvite`](../src/server/team/service.ts) — **один человек — одна активная команда**: при `ACTIVE`-участии в другой команде возвращается `ALREADY_IN_TEAM` («сначала покинь текущую»). Идемпотентность того же приглашения сохранена.
- Агрегаты и счётчики руководителя отбираются по `ACTIVE`-участникам: [`findLeaderCycleSummary`](../src/db/survey/repository.ts), [`findLeaderMemberScores`](../src/db/leader/repository.ts), [`recomputeLeaderRatings`](../src/server/survey/leader-ratings.ts). Вышедший не влияет на светофор, счётчик «X из Y» и среднюю оценку.
- Состав для сотрудника ([`findMemberTeamRoster`](../src/db/team/member-repository.ts)) показывает только `ACTIVE`-участников.
- UI: кнопка «Покинуть команду» в member-виде [`/team`](../src/app/team/page.tsx) с подтверждением в два нажатия ([`LeaveTeamForm`](../src/components/team/leave-team-form.tsx)); после выхода — редирект в `/profile`.

### Принятые решения
- Выход доступен только сотруднику; руководитель должен распустить команду (за рамками).
- Псевдоним при выходе освобождается и может достаться новому участнику.
- Личные данные (ответы, результаты, открытые профили) при выходе сохраняются, но перестают быть видны команде.
- Открытость профиля (`InstrumentShare`) — настройка пользователя, не команды: при вступлении в новую команду сохраняется.

### Проверено
- `typecheck`, `lint` — зелёные; unit (277) и интеграционные (342 под `RUN_DB_TESTS=1`) — зелёные.
- Интеграционные сценарии: выход освобождает псевдоним и убирает из состава, затем вступление в новую команду (`getActorContext` переключается); `ALREADY_IN_TEAM` до выхода; `LEADER_CANNOT_LEAVE`.
- Маршруты `/team`, `/profile`, `/leader` компилируются (307 → вход); `/api/health` → `{"status":"ok"}`.

### За рамками
- Роспуск/удаление команды руководителем и передача владения.
- Уведомление руководителя о выходе участника.
- Восстановление прежнего псевдонима при возврате в ту же команду (берётся свободный).
- Rate limit на выход/вступление — задача 16.
