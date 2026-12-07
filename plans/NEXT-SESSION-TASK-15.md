# Промпт для следующего окна: задача 15 — уведомления (Email + Telegram)

Скопировать целиком в новое окно. Начать в режиме **🏗️ Architect**, после утверждения плана переключиться в **💻 Code**.

---

Ты — ведущий инженер проекта «Забота.» (MVP саморефлексии команды). Мы продолжаем после задач 1–14, деплоя и подключения почты через RuSender. Код пока не меняй: сначала аудит, план, уточняющие вопросы и todo list. Реализацию начинай только после явного одобрения.

## 1. Текущий статус

Прочитай в таком порядке:

1. [`plans/HANDOVER.md`](HANDOVER.md) — точка входа, задачи 1–14 закрыты, есть раздел «Деплой на ВМ» и техдолг.
2. [`plans/mvp-plan.md`](mvp-plan.md) — эпик E9 «Уведомления» и E7 (Р-3, смена цвета команды).
3. [`plans/implementation-rules.md`](implementation-rules.md) — правила слоёв, приватности, тестов и UI.
4. [`refer/design_rules.md`](../refer/design_rules.md) — раздел 9 «Уведомления» (тексты и ограничения), Tone of Voice.
5. [`instructions/ТЗ_на_MVP.docx`](../instructions/ТЗ_на_MVP.docx) — ФТ-21, С-8; частично Р-3 и НФТ.
6. Код: [`prisma/schema.prisma`](../prisma/schema.prisma) (модели `Notification`, `NotificationPreference`, перечисления `NotificationType`, `NotificationChannel`), [`src/server/auth/email.ts`](../src/server/auth/email.ts) (`getEmailSender`, `RuSenderApiEmailSender`), [`src/server/consent/service.ts`](../src/server/consent/service.ts) (каскад), [`src/server/survey/service.ts`](../src/server/survey/service.ts) (`startCycle`, `closeExpiredCycles`), [`src/server/help-signal/service.ts`](../src/server/help-signal/service.ts) (`sendHelpSignal`), [`src/server/leader/service.ts`](../src/server/leader/service.ts), [`src/core/survey/window.ts`](../src/core/survey/window.ts), [`src/server/env.ts`](../src/server/env.ts).
7. [`README.md`](../README.md) — запуск, проверки, деплой, раздел про почту RuSender.

### Что уже готово (задачи 1–14, деплой, почта)

| Область | Статус |
|---|---|
| Каркас, CI, healthcheck, OTP-вход, сессии, роли, consent gate | готово |
| Команда, псевдонимы, AES-256-GCM identity | готово |
| Скоринг, светофор, личный результат (`/result`) | готово |
| Опросы, циклы, окно 3 дня, `Score`, `LeaderRating` | готово |
| LLM: провайдер, промпт, zod, пост-фильтр, фолбэк, `Recommendation`, `LlmLog` | готово |
| Кабинет руководителя `/leader`: светофор, alias-цвета, средняя оценка, 3 шага, своё состояние | готово |
| Сигнал «нужна помощь» (`/help`, кнопка на `/result`, секция в `/leader`, сценарий разговора) | готово |
| Почта: отправка через RuSender HTTP API (`RUSENDER_API_KEY`) и SMTP; `ConsoleEmailSender` в dev | готово |
| Деплой: `Dockerfile`, `docker-compose.prod.yml` (внешний Caddy, сеть `edge`), `.env.production.example` | готово |

Проверки: `typecheck`, `lint`, `test` (176 unit-тестов, 30 интеграционных на БД под `RUN_DB_TESTS=1`), healthcheck `{"status":"ok"}`. Последняя миграция — `20261207001500_help_signal_display_name`.

### Что уже есть для задачи 15

- Модель [`Notification`](../prisma/schema.prisma:429): `userId`, `type`, `channel`, `payload Json`, `sentAt`, `readAt`, `createdAt`. Модель [`NotificationPreference`](../prisma/schema.prisma:444): `userId` (unique), `emailEnabled`, `telegramEnabled`, `telegramChatId`.
- Перечисления: `NotificationType` = `SURVEY_NEW | SURVEY_REMINDER | COLOR_CHANGED | HELP_SIGNAL`; `NotificationChannel` = `EMAIL | TELEGRAM` ([`schema.prisma:68`](../prisma/schema.prisma:68)).
- Отправка почты уже есть и работает: [`getEmailSender()`](../src/server/auth/email.ts:138) возвращает RuSender API / SMTP / console. Для уведомлений канал email переиспользует этот же интерфейс.
- Токен бота: `TELEGRAM_BOT_TOKEN` в схеме env ([`src/server/env.ts:45`](../src/server/env.ts:45)); кода Telegram пока нет.
- Каскад удаления уведомлений уже реализован и покрыт тестами: [`src/server/consent/service.ts:232`](../src/server/consent/service.ts:232) (`notification.deleteMany`, `notificationPreference.deleteMany`).
- Тексты уведомлений описаны в [`refer/design_rules.md`](../refer/design_rules.md) (раздел 9): новый опрос, напоминание через 2 дня, смена цвета, сигнал помощи.
- Истёкшие циклы закрываются оппортунистически при обращении к сервисам опроса ([`closeExpiredCycles`](../src/server/survey/service.ts)) — готовый образец «ленивого» триггера.

### Чего не хватает для задачи 15

- Нет слоя уведомлений: каналов (`NotificationChannel`-абстракция), шаблонов, репозитория, сервиса.
- Нет триггеров: новый опрос, напоминание через 2 дня, смена цвета команды, сигнал помощи.
- Нет чтения/записи `NotificationPreference` и UI настроек (отключение каналов, привязка Telegram).
- Нет Telegram-канала и способа связать пользователя с `telegramChatId`.
- Нет дедупликации и правил «одно напоминание», «смена цвета не чаще раза за цикл».
- Нет worker/cron (задача 17): напоминания и проверки цвета нужно запускать без планировщика.

## 2. Задача 15

**Требования:** ФТ-21 (каналы Email и Telegram, настройки отключения), С-8 (новый опрос, напоминание через 2 дня, смена цвета, сигнал помощи); частично Р-3 (уведомление при переходе в жёлтый/красный не чаще раза за цикл); НФТ (уведомления отключаемы, без баллов и ответов).

**Результат:** участники и руководители получают короткие уведомления по включённым каналам: о новом опросе, напоминание через 2 дня (один раз, только не ответившим), о смене цвета команды (руководителю, не чаще раза за цикл) и о сигнале «нужна помощь» (руководителю). В `/profile` можно отключить каналы и привязать Telegram.

### Границы задачи

- Планировщик worker/cron и pg-boss — задача 17: напоминания и проверку смены цвета запускаем без фонового процесса (оппортунистически при обращении к сервисам или защищённым эндпоинтом).
- Сообщения не содержат баллов, ответов и имён; имя не раскрывается, если сотрудник выбрал псевдоним.
- Одно напоминание на цикл; смена цвета — не чаще раза за цикл.
- Каналы уважают настройки `NotificationPreference`; в dev допускается вывод в консоль вместо реальной отправки.
- Telegram-токен только в env; текст сообщений — из контента.

### Крупные шаги 15.1–15.8

1. **Домен `src/core/notifications/`.** Типы, правила «когда и кому отправлять», дедупликация по ключу (тип + цикл/сигнал), сборка безопасного payload без ПДн. Unit-тесты.
2. **Контент `src/content/notifications.ts`.** Тексты из [`design_rules.md`](../refer/design_rules.md) (раздел 9): новый опрос, напоминание, смена цвета, сигнал помощи; ограничения (без баллов, одно напоминание, отключаемо).
3. **Каналы `src/server/notifications/`.** Интерфейс `NotificationChannel` (`send`), email-канал через [`getEmailSender()`](../src/server/auth/email.ts:138), Telegram-канал через Bot API (`fetch`, токен из env), фабрика и фолбэк.
4. **Репозиторий `src/db/notification/`.** Запись `Notification` (с `sentAt`), проверка существования для дедупа, чтение/запись `NotificationPreference`. Тест приватности (без ПДн).
5. **Сервис `src/server/notifications/service.ts`.** `notifySurveyNew`, `notifySurveyReminder`, `notifyColorChanged`, `notifyHelpSignal`, чтение/сохранение настроек. Без ПДн в логах.
6. **Триггеры.** Новый опрос — в [`startCycle`](../src/server/survey/service.ts); сигнал помощи — в [`sendHelpSignal`](../src/server/help-signal/service.ts); напоминание и смена цвета — в оппортунистической точке (по образцу [`closeExpiredCycles`](../src/server/survey/service.ts)) и/или в защищённом cron-эндпоинте.
7. **Настройки и привязка Telegram.** UI в [`/profile`](../src/app/profile/page.tsx) + Server Actions; способ связи пользователя с `telegramChatId` (webhook с одноразовым кодом или deep-link).
8. **Тесты, документация, проверки.** Unit на домен; интеграционные на репозиторий/сервис (каналы, дедуп, настройки, каскад); обновить [`plans/HANDOVER.md`](HANDOVER.md) и [`README.md`](../README.md).

```mermaid
flowchart TD
    T1[startCycle] --> N[notifySurveyNew]
    T2[sendHelpSignal] --> N4[notifyHelpSignal]
    T3[цикл: прошло 2 дня] --> N2[notifySurveyReminder]
    T5[смена цвета команды] --> N3[notifyColorChanged]
    N --> S[Notification service]
    N2 --> S
    N3 --> S
    N4 --> S
    S --> P{NotificationPreference}
    P -->|email| E[Email через getEmailSender]
    P -->|telegram| G[Telegram Bot API]
    S --> DB[(Notification)]
```

### Инварианты, которые нельзя нарушать

- Уведомления не содержат баллов, ответов и имён; имя не раскрывается при псевдониме.
- Одно напоминание на цикл; смена цвета — не чаще раза за цикл.
- Настройки отключения уважаются: выключенный канал не отправляет.
- Отзыв согласия и удаление аккаунта удаляют `Notification` и `NotificationPreference` (каскад уже есть — проверить тестом).
- Нет ПДн в логах; Telegram-токен только в env.
- Дедупликация: повторный триггер не создаёт дубль уведомления.

### Вопросы, которые нужно задать до реализации

1. **Запуск напоминаний и проверки цвета.** Оппортунистически при обращении к сервисам (рекомендую) или защищённый `GET /api/cron/notifications` с секретом? (worker — задача 17)
2. **Привязка Telegram.** Webhook с одноразовым кодом через бота (рекомендую) или ручной ввод `telegramChatId`?
3. **Каналы по умолчанию.** Email включён, Telegram выключен до привязки (рекомендую)?
4. **Дедупликация.** Ключ `(userId, type, cycleId|signalId)` в `Notification.payload` (рекомендую) или отдельная таблица-маркер?
5. **Смена цвета.** Уведомлять только при переходе в жёлтый/красный (Р-3, рекомендую) или при любом изменении?
6. **Общий выключатель.** Нужен ли единый флаг «отключить все уведомления» помимо каналов?

### Критерии приёмки задачи 15

- [ ] Новый опрос → активным участникам с согласием уходит уведомление по включённым каналам.
- [ ] Напоминание через 2 дня приходит один раз и только не отправившим.
- [ ] Смена цвета команды на жёлтый/красный → руководителю, не чаще раза за цикл.
- [ ] Сигнал «нужна помощь» → руководителю уведомление (доставка из задачи 14).
- [ ] В `/profile` можно отключить каналы и привязать Telegram.
- [ ] В сообщениях и логах нет баллов, ответов и имён.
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
  src/server/help-signal/service.integration.test.ts \
  src/server/notifications/service.integration.test.ts
curl -s http://localhost:3000/api/health
```

- Почта уже настроена: `RUSENDER_API_KEY` в `.env` (RuSender HTTP API). В dev без ключа письма печатаются в консоль.
- Для ручной проверки команды с 4+ принятыми: `npm run dev:team -- --owner you@mail --members 4 --submit`.
- `npm run build` запускать только если готов после него перезапустить дев-сервер: сборка перезаписывает `.next`. Тесты требуют Node 20+ (vite 7).

## 4. Формат ответа

1. Краткий аудит готовности к задаче 15 с файлами-доказательствами.
2. План шагов 15.1–15.8 с границами изменений.
3. Ответы на шесть вопросов или предложенные варианты по умолчанию.
4. Todo list для задачи 15.
5. План на утверждение. Не переключаться в Code и не писать реализацию до явного одобрения.
