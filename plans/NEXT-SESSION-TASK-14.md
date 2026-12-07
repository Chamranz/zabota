# Промпт для следующего окна: задача 14 — сигнал «нужна помощь»

Скопировать целиком в новое окно. Начать в режиме **🏗️ Architect**, после утверждения плана переключиться в **💻 Code**.

---

Ты — ведущий инженер проекта «Забота.» (MVP саморефлексии команды). Мы продолжаем после задач 1–13 и после подготовки деплоя. Код пока не меняй: сначала аудит, план, уточняющие вопросы и todo list. Реализацию начинай только после явного одобрения.

## 1. Текущий статус

Прочитай в таком порядке:

1. [`plans/HANDOVER.md`](HANDOVER.md) — точка входа, задачи 1–13 закрыты, есть раздел «Деплой на ВМ».
2. [`plans/mvp-plan.md`](mvp-plan.md) — эпик E8 «Сигнал нужна помощь» и E9 «Уведомления».
3. [`plans/implementation-rules.md`](implementation-rules.md) — правила слоёв, приватности, тестов и UI.
4. [`refer/design_rules.md`](../refer/design_rules.md) — экран 5 «Нужна помощь», экран 4 (кнопка «Нужна помощь»), Tone of Voice.
5. [`instructions/ТЗ_на_MVP.docx`](../instructions/ТЗ_на_MVP.docx) — ФТ-20, Р-6, С-6, С-8; частично ФТ-15.
6. Код: [`prisma/schema.prisma`](../prisma/schema.prisma) (модель `HelpSignal`), [`src/core/access/leader-view.ts`](../src/core/access/leader-view.ts) (`buildHelpSignalView`), [`src/core/access/policy.ts`](../src/core/access/policy.ts), [`src/core/access/types.ts`](../src/core/access/types.ts), [`src/content/help.ts`](../src/content/help.ts), [`src/app/(employee)/help/page.tsx`](../src/app/%28employee%29/help/page.tsx), [`src/app/(employee)/result/page.tsx`](../src/app/%28employee%29/result/page.tsx), [`src/components/result/result-view.tsx`](../src/components/result/result-view.tsx), [`src/app/leader/page.tsx`](../src/app/leader/page.tsx), [`src/server/leader/service.ts`](../src/server/leader/service.ts), [`src/server/consent/service.ts`](../src/server/consent/service.ts) (каскад удаления), [`src/server/auth/actor.ts`](../src/server/auth/actor.ts).
7. [`README.md`](../README.md) — запуск, проверки, деплой.

### Что уже готово (задачи 1–13 и деплой)

| Область | Статус |
|---|---|
| Каркас, CI, healthcheck, OTP-вход, сессии, роли, consent gate | готово |
| Команда, псевдонимы, AES-256-GCM identity | готово |
| Скоринг, светофор, личный результат (`/result`) | готово |
| Опросы, циклы, окно 3 дня, `Score`, `LeaderRating` | готово |
| LLM: провайдер, промпт, zod, пост-фильтр, фолбэк, `Recommendation`, `LlmLog` | готово |
| Кабинет руководителя `/leader`: светофор, alias-цвета, средняя оценка, 3 шага с отметками, своё состояние | готово |
| Деплой: `Dockerfile`, `docker-compose.prod.yml` (внешний Caddy, сеть `edge`), SMTP (nodemailer), `.env.production.example` | готово |

Проверки: `typecheck`, `lint`, `test` (159 unit-тестов, 23 интеграционных на БД под `RUN_DB_TESTS=1`), healthcheck `{"status":"ok"}`. Последняя миграция — `20261130201500_survey_cycle_active_unique`.

### Что уже есть для задачи 14

- Модель [`HelpSignal`](../prisma/schema.prisma:408): `teamId`, `membershipId`, `aliasId`, `withName`, `reason`, `status` (`NEW | ACKNOWLEDGED`), `createdAt`, `acknowledgedAt`. Миграция под неё уже применена (модель в начальной схеме).
- Домен-проекция [`buildHelpSignalView`](../src/core/access/leader-view.ts:85) — `{ aliasLabel, displayName }`, где `displayName` только при `withName`.
- Политика: действие `send:help_signal` (сотрудник, своя команда) и `view:help_signals` (руководитель) в [`policy.ts`](../src/core/access/policy.ts:3).
- Экран [`/help`](../src/app/%28employee%29/help/page.tsx) — заглушка `EmployeePlaceholder` (экран 5).
- Контакты помощи при красной зоне ([`src/content/help.ts`](../src/content/help.ts)) уже показываются на `/result` — это **не** сигнал, не путать.

### Чего не хватает для задачи 14

- Нет репозитория чтения/записи `HelpSignal` (создание, список для руководителя, acknowledge, проверка владельца).
- Нет сервиса отправки сигнала (выбор «псевдоним/имя» + повод) и сервиса чтения для руководителя.
- Нет Server Actions отправки и подтверждения.
- Нет места для имени при `withName`: в `HelpSignal` нет колонки `displayName`, а [`buildHelpSignalView`](../src/core/access/leader-view.ts:85) ожидает `name`. Нужно решение (миграция).
- Нет UI экрана 5 (форма) и блока сигналов в кабинете руководителя со сценарием первого разговора.
- Нет кнопки «Нужна помощь» на `/result`.
- Нет тестов приватности и идемпотентности.

## 2. Задача 14

**Требования:** ФТ-20, Р-6, С-6; частично ФТ-15 (контакты при красном — уже есть); частично С-8 (доставка уведомлений — задача 15).

**Результат:** сотрудник отправляет сигнал «нужна помощь» с экрана `/help` (и кнопкой с `/result`), выбирая «под псевдонимом / с именем» и короткий повод. Руководитель видит сигнал в кабинете: псевдоним (имя — только если сотрудник сам открыл), повод и время; видит сценарий первого разговора и может отметить «принял к работе». Всё без лишних персональных данных.

### Границы задачи

- Доставка уведомлений Email/Telegram — задача 15: здесь сигнал создаётся и отображается в кабинете; отправку не делаем.
- Контакты бесплатной психологической помощи при красном цвете (ФТ-15) уже реализованы — не дублировать.
- Имя показывается только при `withName`; иначе только псевдоним.
- Только своя команда; отправлять может только активный участник с активным согласием.

### Крупные шаги 14.1–14.7

1. **Имя при `withName`.** Добавить `HelpSignal.displayName String?` (миграция) или выбрать иной источник. Рекомендация: колонка `displayName`, заполняется сотрудником при отправке с именем. Обновить DTO/проекцию при необходимости.
2. **Read/write модель `src/db/help-signal/`.** `createHelpSignal`, `findActiveHelpSignalsForTeam` (NEW, по времени), `findHelpSignalForMembership` (идемпотентность/повтор), `acknowledgeHelpSignal`, `findHelpSignalTeam` (проверка владельца). Без join `Membership → User`; имя — только из `displayName`. Плюс статический тест приватности.
3. **Домен `src/core/help-signal/`.** Список поводов, DTO для сотрудника (своё состояние сигнала) и для руководителя (через [`buildHelpSignalView`](../src/core/access/leader-view.ts:85)), тексты и сценарий первого разговора в `src/content/help-signal.ts`. Плюс unit-тесты.
4. **Сервис `src/server/help-signal/service.ts`.** `sendHelpSignal(userId, { withName, reason, displayName })`, `getMyHelpSignal(userId)`, `getLeaderHelpSignals(userId)`, `acknowledgeHelpSignal(userId, signalId)`. Проверки прав через `policy`, активное согласие. Без ПДн в логах.
5. **Server Actions `src/server/help-signal/actions.ts`.** Отправка и подтверждение с zod и проверкой владельца.
6. **UI.** Экран 5 `/help` (форма: псевдоним/имя, повод, отправка/отмена), кнопка «Нужна помощь» на `/result`, блок сигналов в `/leader` со сценарием первого разговора и отметкой «принял к работе». Mobile-first 375px, статус словом.
7. **Тесты, документация, проверки.** Unit на домен; интеграционные на репозиторий/сервис (нет ПДн, имя только при `withName`, идемпотентность, acknowledge только своей команды, каскад при отзыве согласия); обновить [`plans/HANDOVER.md`](HANDOVER.md) и [`README.md`](../README.md); проверить 375px.

```mermaid
flowchart TD
    R[Сотрудник на /help или кнопка с /result] --> F[Выбор: псевдоним или имя + повод]
    F --> S[sendHelpSignal]
    S --> HS[(HelpSignal NEW)]
    HS --> L[Руководитель в /leader]
    L --> V[buildHelpSignalView: псевдоним, имя только при withName]
    L --> G[Сценарий первого разговора]
    L --> A[acknowledgeHelpSignal]
    A --> HS
```

### Инварианты, которые нельзя нарушать

- Руководитель получает только alias-проекцию; имя — только при `withName`.
- В контексте руководителя нет join `Membership → User`.
- Нет ПДн, имени и свободного текста в логах.
- Отзыв согласия и удаление аккаунта удаляют `HelpSignal` (каскад уже есть — проверить тестом).
- Сигнал доступен только своей команде; отправка — только активному участнику с согласием.
- Идемпотентность: повторная отправка не создаёт дублей.

### Вопросы, которые нужно задать до реализации

1. **Хранение имени.** Добавить `HelpSignal.displayName String?` (рекомендую) или показывать email? Рекомендация: `displayName`, заполняет сам сотрудник.
2. **Идемпотентность.** Один активный сигнал на участника (повтор обновляет) или несколько? Рекомендация: один `NEW` на участника в команде; повтор обновляет.
3. **Поводы.** Фиксированный список из контента (рекомендую) или свободный текст? Рекомендация: список, свободный текст не храним.
4. **Где сигналы руководителю.** Секция в `/leader` (рекомендую) или отдельный `/leader/signals`?
5. **Доставка.** Ограничиться кабинетом (рекомендую; каналы — задача 15) или сделать заглушку уведомления?

### Критерии приёмки задачи 14

- [ ] Сотрудник отправляет сигнал с выбором «псевдоним / имя» и коротким поводом.
- [ ] Руководитель видит сигнал под псевдонимом; имя — только при `withName`.
- [ ] Руководитель видит сценарий первого разговора и может отметить «принял к работе».
- [ ] Кнопка «Нужна помощь» на `/result` ведёт на `/help`.
- [ ] Повторная отправка идемпотентна; чужие сигналы недоступны.
- [ ] В DTO и логах нет `userId`, `email`, `membershipId` и ответов.
- [ ] Unit и интеграционные тесты зелёные, 375px проверен, ПДн в логах нет.

## 3. Проверки

```bash
PATH="/home/kamran/.nvm/versions/node/v24.20.0/bin:$PATH" npm run typecheck
PATH="/home/kamran/.nvm/versions/node/v24.20.0/bin:$PATH" npm run lint
PATH="/home/kamran/.nvm/versions/node/v24.20.0/bin:$PATH" npm test
RUN_DB_TESTS=1 DATABASE_URL="postgresql://zabota:zabota@localhost:5433/zabota?schema=public" \
  PATH="/home/kamran/.nvm/versions/node/v24.20.0/bin:$PATH" npx vitest run \
  src/server/consent/service.integration.test.ts \
  src/server/team/service.integration.test.ts \
  src/server/survey/service.integration.test.ts \
  src/server/result/service.integration.test.ts \
  src/server/llm/service.integration.test.ts \
  src/server/leader/service.integration.test.ts \
  src/server/help-signal/service.integration.test.ts
curl -s http://localhost:3000/api/health
```

Для ручной проверки нужна команда с 4+ принятыми: используй `npm run dev:team -- --owner you@mail --members 4 --submit`, затем отправь сигнал с `/help` под сотрудником и открой `/leader` под руководителем.

`npm run build` запускать только если готов после него перезапустить дев-сервер: сборка перезаписывает `.next`. Тесты требуют Node 20+ (vite 7); на Node 18 конфиг Vitest не грузится.

## 4. Формат ответа

1. Краткий аудит готовности к задаче 14 с файлами-доказательствами.
2. План шагов 14.1–14.7 с границами изменений.
3. Ответы на пять вопросов или предложенные варианты по умолчанию.
4. Todo list для задачи 14.
5. План на утверждение. Не переключаться в Code и не писать реализацию до явного одобрения.
