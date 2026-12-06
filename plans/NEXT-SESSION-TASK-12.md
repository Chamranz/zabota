# Промпт для следующего окна: задача 12 — LLM-рекомендации и шаги руководителю

Скопировать целиком в новое окно. Начать в режиме **🏗️ Architect**, после утверждения плана переключиться в **💻 Code**.

---

Ты — ведущий инженер проекта «Забота.» (MVP саморефлексии команды). Мы продолжаем после закрытой задачи 11. Код пока не меняй: сначала аудит, план, уточняющие вопросы и todo list. Реализацию начинай только после явного одобрения.

## 1. Текущий статус

Прочитай в таком порядке:

1. [`plans/HANDOVER.md`](HANDOVER.md) — точка входа, задачи 1–11 закрыты.
2. [`plans/mvp-plan.md`](mvp-plan.md) — архитектура, модель данных, контур LLM, инварианты приватности.
3. [`plans/implementation-rules.md`](implementation-rules.md) — правила слоёв, LLM, тестов и UI.
4. [`refer/design_rules.md`](../refer/design_rules.md) — дизайн-токены, тексты, экраны 4–5, 8–9.
5. [`instructions/ТЗ_на_MVP.docx`](../instructions/ТЗ_на_MVP.docx) — ФТ-13, ФТ-14, Р-3, Р-4, Р-5.
6. [`prisma/schema.prisma`](../prisma/schema.prisma), [`prisma/seed.ts`](../prisma/seed.ts), [`src/core/result/`](../src/core/result/), [`src/server/result/`](../src/server/result/), [`src/server/survey/leader-ratings.ts`](../src/server/survey/leader-ratings.ts), [`src/core/access/leader-view.ts`](../src/core/access/leader-view.ts), [`src/server/env.ts`](../src/server/env.ts).
7. [`README.md`](../README.md) — запуск и проверки.

### Что уже готово (задачи 1–11)

| Область | Файлы | Статус |
|---|---|---|
| Каркас, CI, healthcheck | [`package.json`](../package.json), [`src/app/api/health/route.ts`](../src/app/api/health/route.ts) | готово |
| Схема БД, 3 миграции, seed | [`prisma/schema.prisma`](../prisma/schema.prisma), [`prisma/seed.ts`](../prisma/seed.ts) | готово |
| OTP-вход, сессии, роли, consent gate | [`src/server/auth/`](../src/server/auth/), [`src/server/consent/`](../src/server/consent/) | готово |
| Команда, псевдонимы, AES-256-GCM identity | [`src/core/team/`](../src/core/team/), [`src/core/privacy/`](../src/core/privacy/), [`src/server/team/`](../src/server/team/) | готово |
| Скоринг, светофор, личный цвет | [`src/core/scoring/`](../src/core/scoring/) | готово, 17 тестов |
| Опросы, циклы, окно 3 рабочих дня, автосохранение, `Score`, `SUBMITTED` | [`src/core/survey/`](../src/core/survey/), [`src/server/survey/`](../src/server/survey/) | готово, 21 unit + 3 интеграционных |
| Личный результат: цвет, три направления, интерпретации, 2–3 совета из практик, блок помощи | [`src/core/result/`](../src/core/result/), [`src/db/result/`](../src/db/result/), [`src/server/result/`](../src/server/result/), [`src/app/(employee)/result/`](../src/app/%28employee%29/result/) | готово, 15 unit + 4 интеграционных |

Проверки: `typecheck`, `lint`, `test` (115 unit-тестов, 11 интеграционных на БД под `RUN_DB_TESTS=1`), healthcheck отвечает `{"status":"ok"}`. Последняя миграция — `20261130201500_survey_cycle_active_unique`.

Запуск: PostgreSQL в Docker на порту 5433, дев-сервер на http://localhost:3000. Prisma-клиент перегенерирован, дев-сервер перезапущен.

### Что уже есть для задачи 12

- Модели [`Recommendation`](../prisma/schema.prisma), [`LeaderStep`](../prisma/schema.prisma), [`LlmLog`](../prisma/schema.prisma) в схеме; пока не используются в коде.
- Enum [`Feedback`](../prisma/schema.prisma) `USEFUL | NOT_USEFUL` — поле `Recommendation.feedback`.
- Библиотека [`Practice`](../prisma/schema.prisma): 9 активных практик, по 3 на направление, с `key`, `title`, `summary`.
- Домен [`src/core/result/`](../src/core/result/): [`selectAdvice`](../src/core/result/result.ts) уже умеет подбирать 2–3 практики; это готовый фолбэк.
- Переменные окружения в [`src/server/env.ts`](../src/server/env.ts): `LLM_PROVIDER` (`fake | yandex | gigachat`, по умолчанию `fake`), `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_TIMEOUT_MS`.
- Пересчёт [`LeaderRating`](../src/server/survey/leader-ratings.ts) только при 4+ ответивших, результат руководителя исключён.
- Leader-safe DTO [`buildLeaderTeamView`](../src/core/access/leader-view.ts) без ПДн.
- Экран результата [`/result`](../src/app/%28employee%29/result/page.tsx) показывает советы из практик, но без кнопок «Полезно / Не очень».

### Чего не хватает для задачи 12

- Нет интерфейса `LlmProvider`, `FakeProvider` и реального адаптера российского провайдера.
- Нет версионированного системного промпта и запретов из ТЗ.
- Нет zod-схемы ответа модели и пост-фильтра.
- Нет записи `Recommendation` при отправке опроса и чтения сохранённых рекомендаций.
- Нет обратной связи «Полезно / Не очень» (отложена из задачи 11).
- Нет генерации и хранения `LeaderStep` (3 шага на неделю).
- Нет записи `LlmLog` без идентификаторов и TTL 30 дней.

## 2. Задача 12

**Требования:** ФТ-13 (рекомендации), ФТ-14 (3 шага руководителю). Частично готовят ФТ-07, ФТ-17, Р-3.

**Результат:** после отправки опроса сотрудник получает 2–3 персональных совета от LLM (при сбое — фолбэк из практик) и может оценить каждый «Полезно / Не очень». Руководитель получает 3 конкретных шага на неделю по цвету и слабому направлению команды. UI шагов руководителя — задача 13; здесь контракт, генерация и хранение.

### Границы задачи

- Реальные вызовы провайдера в тестах **не делаем**: только `FakeProvider` и инъекция ошибок.
- Кабинет руководителя (светофор, экран шагов, отметки «сделал») — задача 13.
- Сигнал «Нужна помощь» и уведомления — задачи 14–15.
- pg-boss, worker и cron — задача 17. В этой задаче генерация синхронная с таймаутом и фолбэком либо отложенная попытка при открытии результата.
- LLM не получает ПДн, псевдонимы, почту и свободный текст.

### Крупные шаги 12.1–12.8

1. **Домен `src/core/llm/`.** Чистые функции: типы запроса из whitelisted полей (`direction`, `score`, `color`, `practiceIds`), zod-схема ответа (2–3 совета, у каждого `direction` и `practiceId`), пост-фильтр запретов, выбор фолбэка, константа `promptVersion`.
2. **Промпт `src/server/llm/prompts/`.** Версионированный системный промпт с запретами из ТЗ: без диагнозов, лекарств, обещаний, поиска автора псевдонима и санкций. Изменения — только с повышением версии.
3. **Провайдер `src/server/llm/`.** Интерфейс `LlmProvider` с `generateEmployeeAdvice` и `generateLeaderSteps`; `FakeProvider` для тестов; реальный адаптер под `yandex` или `gigachat` за интерфейсом; таймаут из env; обработка ошибок и невалидного JSON.
4. **Репозиторий `src/db/recommendation/`.** Запись `Recommendation` (submission, direction, practiceId, text, model, promptVersion), чтение своих рекомендаций, запись `feedback`. Запись `LlmLog` без идентификаторов.
5. **Сервис `src/server/llm/service.ts`.** Генерация рекомендаций, валидация и пост-фильтр, фолбэк на [`selectAdvice`](../src/core/result/result.ts), запись `Recommendation` и `LlmLog`; TTL 30 дней, оппортунистическая очистка.
6. **Интеграция в результат.** [`/result`](../src/app/%28employee%29/result/page.tsx) показывает сохранённые рекомендации; Server Action пишет `feedback`; при отсутствии рекомендаций — текущий фолбэк из практик.
7. **Шаги руководителю.** Генерация 3 `LeaderStep` по цвету команды и слабому направлению при 4+ ответивших; хранение по циклу; DTO без ПДн для задачи 13.
8. **Тесты, документация, проверки.** Unit на схему, пост-фильтр и фолбэк; интеграционные на запись `Recommendation`, `feedback`, `LeaderStep`, `LlmLog`; обновить [`plans/HANDOVER.md`](HANDOVER.md) и [`README.md`](../README.md); проверить 375px.

```mermaid
sequenceDiagram
    participant S as Сотрудник
    participant A as Приложение
    participant DB as PostgreSQL
    participant M as LLM провайдер
    S->>A: Отправить ответы
    A->>DB: Ответы, баллы, цвет в транзакции
    A->>M: Запрос из whitelisted полей
    M-->>A: JSON по схеме
    A->>A: Валидация zod и пост-фильтр
    alt Валидно
        A->>DB: Сохранить Recommendation
    else Ошибка или таймаут
        A->>DB: Фолбэк из Practice
    end
    A-->>S: Результат и 2–3 совета
```

### Инварианты, которые нельзя нарушать

- LLM не видит ПДн: только `direction`, `score`, `color`, `practiceIds`. Ни имён, ни псевдонимов, ни свободного текста.
- `LlmLog` без идентификаторов пользователя; TTL 30 дней.
- Таймаут и фолбэк обязательны: пользователь не должен видеть ошибку LLM.
- Пост-фильтр запрещает диагнозы, медицинские термины, обещания, поиск автора псевдонима и санкции.
- Шаги руководителю — только при 4+ ответивших и без привязки к конкретному человеку.
- Оценка «Полезно / Не очень» пишется в `Recommendation.feedback`.
- Ответы, баллы и ПДн конкретного человека не пишутся в логи.

### Вопросы, которые нужно задать до реализации

1. **Когда генерировать.** Синхронно при отправке с коротким таймаутом и фолбэком или отложенно при открытии результата? Рекомендация: синхронно при отправке, перевод в pg-boss — задача 17.
2. **Провайдер.** Какой российский провайдер первым (yandex или gigachat) и кто даёт ключ? Рекомендация: `FakeProvider` по умолчанию, один реальный адаптер за интерфейсом, ключ только в env.
3. **Журнал.** Хранить в `LlmLog` сырой ответ или только валидированный? Рекомендация: обезличенный сырой ответ для отладки, без идентификаторов, TTL 30 дней.
4. **Шаги руководителю.** Генерировать сразу в 12 или только контракт и DTO, а генерацию вынести в 13? Рекомендация: генерация и хранение в 12, UI — в 13.
5. **Обратная связь.** Оценивать каждый совет отдельно или блок целиком? Рекомендация: каждая `Recommendation` отдельно.

### Критерии приёмки задачи 12

- [ ] `LlmProvider` за интерфейсом, `FakeProvider` для тестов, реальный адаптер по env.
- [ ] Системный промпт версионирован, изменения только с повышением версии.
- [ ] Ответ модели проходит zod-схему и пост-фильтр запретов.
- [ ] 2–3 рекомендации сохраняются в `Recommendation` с `practiceId`, `model`, `promptVersion`.
- [ ] При ошибке, таймауте или невалидном JSON пользователь видит фолбэк из практик.
- [ ] `LlmLog` без идентификаторов, TTL 30 дней.
- [ ] «Полезно / Не очень» сохраняется в `Recommendation.feedback`.
- [ ] 3 шага руководителю генерируются при 4+ и не содержат ПДн.
- [ ] Unit и интеграционные тесты зелёные, 375px проверен, ПДн в логах нет.

## 3. Проверки

```bash
npm run typecheck && npm run lint && npm test
RUN_DB_TESTS=1 npx vitest run src/server/consent/service.integration.test.ts src/server/team/service.integration.test.ts src/server/survey/service.integration.test.ts src/server/result/service.integration.test.ts src/server/llm/service.integration.test.ts
curl -s http://localhost:3000/api/health
```

`npm run build` запускать только если готов после него перезапустить dev-сервер: сборка перезаписывает `.next`. Дев-сервер запущен фоновым процессом; при перезапуске не использовать `pkill -f "next dev"` в той же команде, где встречается эта строка.

## 4. Формат ответа

1. Краткий аудит готовности к задаче 12 с файлами-доказательствами.
2. План шагов 12.1–12.8 с границами изменений.
3. Ответы на пять вопросов или предложенные варианты по умолчанию.
4. Todo list для задачи 12.
5. План на утверждение. Не переключаться в Code и не писать реализацию до явного одобрения.
