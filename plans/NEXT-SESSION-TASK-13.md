# Промпт для следующего окна: задача 13 — кабинет руководителя (светофор, шаги, оценка)

Скопировать целиком в новое окно. Начать в режиме **🏗️ Architect**, после утверждения плана переключиться в **💻 Code**.

---

Ты — ведущий инженер проекта «Забота.» (MVP саморефлексии команды). Мы продолжаем после закрытой задачи 12. Код пока не меняй: сначала аудит, план, уточняющие вопросы и todo list. Реализацию начинай только после явного одобрения.

## 1. Текущий статус

Прочитай в таком порядке:

1. [`plans/HANDOVER.md`](HANDOVER.md) — точка входа, задачи 1–12 закрыты.
2. [`plans/mvp-plan.md`](mvp-plan.md) — архитектура, модель данных, эпики E5 и E7.
3. [`plans/implementation-rules.md`](implementation-rules.md) — правила слоёв, приватности, тестов и UI.
4. [`refer/design_rules.md`](../refer/design_rules.md) — дизайн-токены, тексты, экраны 7–9.
5. [`instructions/ТЗ_на_MVP.docx`](../instructions/ТЗ_на_MVP.docx) — ФТ-07, ФТ-14, ФТ-17, ФТ-18, ФТ-19; Р-2, Р-3, Р-4, Р-5.
6. [`prisma/schema.prisma`](../prisma/schema.prisma), [`src/core/scoring/`](../src/core/scoring/), [`src/core/access/`](../src/core/access/), [`src/core/result/`](../src/core/result/), [`src/db/survey/repository.ts`](../src/db/survey/repository.ts), [`src/db/team/leader-repository.ts`](../src/db/team/leader-repository.ts), [`src/server/survey/service.ts`](../src/server/survey/service.ts), [`src/server/llm/leader-steps.ts`](../src/server/llm/leader-steps.ts), [`src/db/leader-step/repository.ts`](../src/db/leader-step/repository.ts), [`src/app/team/page.tsx`](../src/app/team/page.tsx), [`src/content/result.ts`](../src/content/result.ts).
7. [`README.md`](../README.md) — запуск и проверки, включая dev-скрипт `scripts/dev-ready-team.ts`.

### Что уже готово (задачи 1–12)

| Область | Файлы | Статус |
|---|---|---|
| Каркас, CI, healthcheck | [`package.json`](../package.json), [`src/app/api/health/route.ts`](../src/app/api/health/route.ts) | готово |
| Схема БД, 3 миграции, seed | [`prisma/schema.prisma`](../prisma/schema.prisma), [`prisma/seed.ts`](../prisma/seed.ts) | готово |
| OTP-вход, сессии, роли, consent gate | [`src/server/auth/`](../src/server/auth/), [`src/server/consent/`](../src/server/consent/) | готово |
| Команда, псевдонимы, AES-256-GCM identity | [`src/core/team/`](../src/core/team/), [`src/core/privacy/`](../src/core/privacy/), [`src/server/team/`](../src/server/team/), [`src/db/team/`](../src/db/team/) | готово |
| Скоринг, светофор, личный цвет | [`src/core/scoring/`](../src/core/scoring/) | готово, 17 тестов |
| Опросы, циклы, окно 3 рабочих дня, `Score`, `SUBMITTED`, `LeaderRating` при 4+ | [`src/core/survey/`](../src/core/survey/), [`src/server/survey/`](../src/server/survey/) | готово |
| Личный результат: цвет, направления, интерпретации, советы, помощь | [`src/core/result/`](../src/core/result/), [`src/server/result/`](../src/server/result/), [`src/app/(employee)/result/`](../src/app/%28employee%29/result/) | готово |
| LLM: провайдер, промпт, zod, пост-фильтр, фолбэк, `Recommendation`, обратная связь, `LlmLog` | [`src/core/llm/`](../src/core/llm/), [`src/server/llm/`](../src/server/llm/), [`src/db/recommendation/`](../src/db/recommendation/) | готово, 8 unit на провайдер |
| Генерация 3 `LeaderStep` при 4+ | [`src/server/llm/leader-steps.ts`](../src/server/llm/leader-steps.ts), [`src/db/leader-step/repository.ts`](../src/db/leader-step/repository.ts) | готово |

Проверки: `typecheck`, `lint`, `test` (146 unit-тестов, 18 интеграционных на БД под `RUN_DB_TESTS=1`), healthcheck `{"status":"ok"}`. Последняя миграция — `20261130201500_survey_cycle_active_unique`.

Реальный LLM настроен локально (`.env`, aitunnel/qwen, `LLM_REASONING_EFFORT=none`), в тестах всегда `FakeProvider` (см. [`vitest.config.ts`](../vitest.config.ts)). Для локальной проверки без реальной команды есть [`scripts/dev-ready-team.ts`](../scripts/dev-ready-team.ts) (`npm run dev:team -- --owner you@mail --members 4 --submit`).

### Что уже есть для задачи 13

- Домен светофора команды: [`aggregateTeam`](../src/core/scoring/scoring.ts:145) — цвет команды, `weakestDirection`, порог 4+; пока используется только в тестах.
- Домен alias-проекций: [`buildLeaderTeamView`](../src/core/access/leader-view.ts:42) — `LeaderMemberView { aliasLabel, emoji, color, weakestDirection }`, скрывает цвета при <4, исключает `isLeaderSelf`.
- DTO шагов: [`buildLeaderStepsView`](../src/core/access/leader-view.ts:120) — без ПДн.
- Пересчёт средних: [`recomputeLeaderRatings`](../src/server/survey/leader-ratings.ts:18) → `LeaderRating { cycleId, direction, avgScore, answersCount }` (в т.ч. `LEADER`).
- Сводка цикла счётчиками: [`getLeaderCycleSummary`](../src/server/survey/service.ts:569), [`findLeaderCycleSummary`](../src/db/survey/repository.ts:220).
- Генерация шагов: [`ensureLeaderStepsForCycle`](../src/server/llm/leader-steps.ts:49) — вызывается после отправки при 4+.
- Политика доступа: действия `view:team_traffic`, `view:member_colors`, `view:leader_rating` в [`policy.ts`](../src/core/access/policy.ts:3).
- Кабинет команды уже есть: [`/team`](../src/app/team/page.tsx) (готовность, ссылка, участники, статус цикла, настройки) — но без светофора, шагов и средней оценки.
- Шаги хранятся в `LeaderStep` с полями `doneAt` и `feedback` — UI и запись ещё не сделаны.

### Чего не хватает для задачи 13

- Нет read-модели кабинета: чтение по циклу баллов участников **под псевдонимами** (без `Membership → User`), командного агрегата и `LeaderRating` для `LEADER`.
- Нет сервиса `getLeaderDashboard`, проверяющего права и порог 4+.
- Нет Server Actions для отметки `LeaderStep.doneAt` и `LeaderStep.feedback`.
- Нет экранов 7–9: светофор команды, три шага с «сделал»/«полезно», состояние руководителя.
- Нет навигации из `/team` и `/profile` в кабинет.
- Нет тестов приватности read-модели и порога.

## 2. Задача 13

**Требования:** ФТ-07 (порог 4+), ФТ-14 (3 шага + «сделал»), ФТ-17 (цвет команды, alias-цвета, слабое направление), ФТ-18 (состояние руководителя без блока «Я и руководитель», не входит в цвет команды), ФТ-19 (средняя оценка руководителя без разбивки). Истории Р-2, Р-4, Р-5; частично Р-3.

**Результат:** руководитель открывает кабинет и видит светофор команды (цвет команды, цвета по псевдонимам при 4+, слабое направление, число ответивших), среднюю оценку себя командой (только среднее), три шага на неделю с отметками «сделал» и «полезно/нет», а также своё состояние. Всё без персональных данных и без join к пользователям.

### Границы задачи

- Уведомление о смене цвета (Р-3) — задача 15: здесь только готовим данные, отправку не делаем.
- Сигнал «нужна помощь» — задача 14.
- Генерация `LeaderStep` уже есть в задаче 12; здесь UI, чтение и отметки. Допустима ленивая до-генерация при открытии кабинета (`ensureLeaderStepsForCycle`).
- Только своя команда; alias-проекции; агрегаты только при 4+; результат руководителя не входит в цвет команды.
- Никаких `userId`, `email`, `membershipId` в DTO и логах.

### Крупные шаги 13.1–13.7

1. **Read-модель `src/db/leader/`.** Чтение по циклу: участники с псевдонимом и их `Score` (без join к пользователям), командный агрегат через [`aggregateTeam`](../src/core/scoring/scoring.ts:145), `LeaderRating` по `LEADER`, `LeaderStep` цикла. Отдельный файл со статическим тестом приватности (нет `alias`-join к `User`, нет `email`/`userId`).
2. **Домен `src/core/leader/`.** Чистые DTO: `buildLeaderDashboardView` (цвет команды, слабое направление, число ответивших, статус `INSUFFICIENT_DATA` при <4, alias-цвета), `buildLeaderRatingView` (только среднее и число ответивших), переиспользование [`buildLeaderStepsView`](../src/core/access/leader-view.ts:120). Плюс тексты в `src/content/leader.ts`.
3. **Сервис `src/server/leader/service.ts`.** `getLeaderDashboard(userId)` — проверка прав (`view:team_traffic`), активный/последний цикл, сборка DTO, ленивая до-генерация шагов. Без ПДн.
4. **Server Actions `src/server/leader/actions.ts`.** `toggleLeaderStepDoneAction` (проставляет/снимает `doneAt`) и `setLeaderStepFeedbackAction` («полезно / не очень»). Проверка, что шаг принадлежит циклу команды руководителя; zod.
5. **UI `/leader`** ([`src/app/leader/page.tsx`](../src/app/leader/page.tsx)) — экраны 7–9: светофор команды, alias-цвета при 4+, слабое направление, число ответивших, средняя оценка руководителя, три шага с отметками, своё состояние (ссылка/секция). Mobile-first 375px, статус всегда словом.
6. **Навигация.** Ссылки на кабинет из [`/team`](../src/app/team/page.tsx) и [`/profile`](../src/app/profile/page.tsx); редирект не-руководителя.
7. **Тесты, документация, проверки.** Unit на DTO и порог; интеграционные на read-модель (нет ПДн, при 3 ответах цветов нет), отметки шагов, среднюю оценку; обновить [`plans/HANDOVER.md`](HANDOVER.md) и [`README.md`](../README.md); проверить 375px.

```mermaid
flowchart TD
    L[Руководитель открывает /leader] --> S[getLeaderDashboard]
    S --> C{Ответивших 4+}
    C -->|нет| I[INSUFFICIENT_DATA: без цветов]
    C -->|да| A[aggregateTeam: цвет команды, слабое направление]
    A --> M[alias-цвета участников]
    A --> R[средняя оценка руководителя: только среднее]
    S --> ST[3 LeaderStep + отметки сделал/полезно]
```

### Инварианты, которые нельзя нарушать

- В контексте руководителя нет join `Membership → User`; только псевдонимы и агрегаты.
- Цвета и средние только при 4+; при меньшем числе — «недостаточно ответов», без намёков.
- Результат руководителя (`isLeaderSelf`) не входит в цвет команды и в число ответивших.
- Блок «Я и руководитель» не входит в личное состояние руководителя.
- Средняя оценка руководителя — только среднее, без разбивки по псевдонимам.
- Отметки «сделал» и «полезно» — только на `LeaderStep` своей команды.
- ПДн, ответы и баллы конкретного человека не пишутся в логи.

### Вопросы, которые нужно задать до реализации

1. **Структура кабинета.** Один маршрут `/leader` с секциями экранов 7–9 или отдельные маршруты? Рекомендация: один `/leader` с секциями — проще навигация на мобильном.
2. **Источник агрегата.** Считать светофор из `Score` участников через [`aggregateTeam`](../src/core/scoring/scoring.ts:145) или читать `LeaderRating`? Рекомендация: `aggregateTeam` из баллов (нужны alias-цвета и цвет команды), `LeaderRating` — для средней оценки руководителя.
3. **Отметки шагов.** Разрешить снимать «сделал» и менять «полезно/нет»? Рекомендация: да, обе операции идемпотентны и меняются свободно.
4. **Своё состояние.** Отдельная секция на `/leader` или ссылка на уже готовый `/result`? Рекомендация: секция с кратким цветом и ссылкой на `/result`.
5. **Ленивая генерация шагов.** Вызывать `ensureLeaderStepsForCycle` при открытии кабинета, если шагов нет? Рекомендация: да, при 4+ и отсутствии шагов.

### Критерии приёмки задачи 13

- [ ] Руководитель видит цвет команды, слабое направление и число ответивших.
- [ ] Цвета по псевдонимам показываются только при 4+ ответивших, иначе «недостаточно ответов».
- [ ] Результат руководителя не входит в цвет команды и число ответивших.
- [ ] Средняя оценка руководителя показывается только средним при 4+, без разбивки.
- [ ] Три шага на неделю видны, отметки «сделал» и «полезно/нет» сохраняются.
- [ ] Своё состояние руководителя без блока «Я и руководитель».
- [ ] В DTO и логах нет `userId`, `email`, псевдонимов-связок и ответов.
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
  src/server/leader/service.integration.test.ts
curl -s http://localhost:3000/api/health
```

Для ручной проверки кабинета нужна команда с 4+ ответившими: используй [`scripts/dev-ready-team.ts`](../scripts/dev-ready-team.ts) (`npm run dev:team -- --owner you@mail --members 4 --submit`), затем открой `/leader` под руководителем.

`npm run build` запускать только если готов после него перезапустить дев-сервер: сборка перезаписывает `.next`. Тесты требуют Node 20+ (vite 7); на Node 18 конфиг Vitest не грузится.

## 4. Формат ответа

1. Краткий аудит готовности к задаче 13 с файлами-доказательствами.
2. План шагов 13.1–13.7 с границами изменений.
3. Ответы на пять вопросов или предложенные варианты по умолчанию.
4. Todo list для задачи 13.
5. План на утверждение. Не переключаться в Code и не писать реализацию до явного одобрения.
