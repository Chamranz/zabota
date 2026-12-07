# План разработки MVP «Забота» (саморефлексия команды)

Источник требований: [`instructions/ТЗ_на_MVP.docx`](../instructions/ТЗ_на_MVP.docx)
Дизайн: [`refer/design_rules.md`](../refer/design_rules.md) (сейчас пуст) + брендбук `refer/Заботкина_Курбанов_Брендбук` (бинарный, требует конвертации)

## 1. Рамки MVP

В MVP входит путь **«приглашение → согласие → опрос → результат → светофор → совет»** для двух ролей.

| Входит | Не входит (Позже) |
|---|---|
| 15 user stories (С-1…С-8, Р-1…Р-7) | С-9 динамика, С-10 сильные стороны, С-11 рефлексия, С-12 тесты |
| 20 ФТ с приоритетом MVP | Р-8…Р-10, ФТ-09, ФТ-22…ФТ-28 |
| 10 экранов | Оплата и подписка |
| Пульс-анкета 12 вопросов, 3 направления | Методики с лицензиями (Белбин, Маслач и др.) |
| Email или Telegram-уведомления | HR/бизнес-кабинет, PDF-отчёты |

> **Задача 16 (продукт) — доставлено:** С-10 (открытие профиля руководителю), С-12 (разовые тесты), Р-8 (карта ролей по открытым профилям), Р-9 (тесты руководителя), ФТ-09 (каталог тестов), ФТ-24 (шаринг и карта ролей), ФТ-25 (стиль управления и ограничения), ФТ-26 (климат: выгорание, справедливость, сплочённость). Только открытые и собственные методики; лицензируемые — по-прежнему вне MVP.

**Границы, которые нельзя размывать:**
- Одна команда на руководителя, 1–15 человек. Первый цикл стартует после 1 принятого приглашения.
- Данные деперсонализированы: руководитель видит только псевдонимы и агрегаты при 4+ ответах.
- Баллы и цвет считает сервер. LLM только пишет текст советов.

## 2. Архитектура

```mermaid
flowchart LR
    subgraph Клиенты
        E[Сотрудник мобильный браузер]
        L[Руководитель браузер]
    end
    subgraph Приложение[Next.js 15 App Router в РФ]
        WEB[UI RSC и Server Actions]
        ACC[Access Policy]
        SCORE[Scoring Engine]
        CONTENT[Библиотека практик и интерпретаций]
        LLMAD[LLM Adapter]
        NOTIF[Notification Service]
        JOBS[Worker и планировщик]
    end
    DB[(PostgreSQL 16)]
    Q[[Очередь pg-boss в PostgreSQL]]
    LLM[Российский LLM провайдер]
    MAIL[Email провайдер]
    TG[Telegram Bot API]

    E --> WEB
    L --> WEB
    WEB --> ACC
    ACC --> DB
    WEB --> SCORE
    SCORE --> DB
    SCORE --> CONTENT
    WEB --> Q
    JOBS --> Q
    Q --> LLMAD
    LLMAD --> LLM
    LLMAD --> DB
    Q --> NOTIF
    NOTIF --> MAIL
    NOTIF --> TG
    NOTIF --> DB
```

### Технологический стек (вариант A)

| Слой | Решение | Обоснование |
|---|---|---|
| Фронтенд/бэкенд | Next.js 15 App Router, TypeScript, RSC + Server Actions | Один деплой, минимум инфраструктуры для MVP |
| Стили | Tailwind CSS + токены из дизайн-правил | Быстрый адаптив под мобильный браузер |
| БД | PostgreSQL 16 (Yandex Managed или VPS) | Транзакции, шифрование, pgcrypto |
| ORM | Prisma + миграции | Явная схема, типобезопасность |
| Аутентификация | Собственный OTP по почте (6 цифр, TTL 10 мин), сессия в httpOnly cookie (jose) | ФТ-01, без паролей и внешних SaaS |
| Валидация | zod на границе Server Actions и API | Единые схемы входа/выхода |
| Очередь | pg-boss (на том же PostgreSQL) | Не нужен Redis, задачи LLM и уведомлений |
| Планировщик | Отдельный процесс worker + node-cron | Циклы опросов, напоминания, закрытие окон, TTL логов |
| LLM | Абстракция `LlmProvider`, реализация под российский провайдер | Замена провайдера без правок домена |
| Уведомления | Абстракция `NotificationChannel`: Email + Telegram | ФТ-21, переключаемо настройкой |
| Тесты | Vitest (домен), Playwright (e2e), тесты приватности | Защита инвариантов |
| Логи | pino + healthcheck-эндпоинт | Эксплуатация на VPS |

### Структура каталогов

```
src/
  app/
    (auth)/login/            # OTP: ввод почты, ввод кода
    invite/[token]/          # экран 1: приглашение и «Кто что видит»
    consent/                 # экран 2: согласие
    survey/[cycleId]/        # экран 3: опрос
    result/[submissionId]/   # экран 4: мой результат
    help/                    # экран 5: сигнал помощи
    team/new/                # экран 6: создание команды
    leader/                  # экраны 7–9: светофор, шаги, моё состояние
    profile/                 # матрица доступа, отзыв согласия
    api/                     # route handlers: webhooks, health, cron
  core/                      # чистый домен без I/O
    scoring/                 # calculateScores, colorFor, aggregateTeam
    access/                  # policy.ts — матрица доступа
    privacy/                 # шифрование identity, маскирование DTO
  db/                        # prisma client, репозитории, read-модели
  server/
    actions/                 # Server Actions по доменам
    services/                # оркестрация сценариев
    llm/                     # provider, prompt, schema, fallback
    notifications/           # каналы и шаблоны
    jobs/                    # обработчики очереди и cron
  content/                   # вопросы, интерпретации, практики, сценарии
  components/ui/             # дизайн-система
```

## 3. Модель данных

```mermaid
erDiagram
    USER ||--o{ MEMBERSHIP : has
    USER ||--o{ CONSENT : grants
    TEAM ||--o{ MEMBERSHIP : includes
    TEAM ||--o{ SURVEY_CYCLE : runs
    TEAM ||--o{ ALIAS : owns
    MEMBERSHIP ||--|| ALIAS_ASSIGNMENT : gets
    ALIAS ||--|| ALIAS_ASSIGNMENT : assigned
    SURVEY_CYCLE ||--o{ SUBMISSION : collects
    MEMBERSHIP ||--o{ SUBMISSION : submits
    SUBMISSION ||--o{ ANSWER : contains
    SUBMISSION ||--o{ SCORE : produces
    SUBMISSION ||--o{ RECOMMENDATION : receives
    SURVEY_CYCLE ||--o{ LEADER_STEP : generates
    SURVEY_CYCLE ||--o{ LEADER_RATING : aggregates
    MEMBERSHIP ||--o{ HELP_SIGNAL : sends
    USER ||--o{ NOTIFICATION : receives
```

### Ключевые таблицы

| Таблица | Поля (суть) | Замечания |
|---|---|---|
| `User` | id, email, emailVerifiedAt, role, createdAt, deletedAt | Роль `LEADER` / `MEMBER` |
| `OtpCode` | userId/email, codeHash, expiresAt, attempts | TTL 10 мин, rate limit |
| `Session` | userId, tokenHash, expiresAt | httpOnly cookie |
| `Team` | id, name, ownerUserId, aliasThemeId, frequency, createdAt | frequency: WEEK/BIWEEK/MONTH |
| `Membership` | id, teamId, userId, role, status, joinedAt, nameVisible | status: INVITED/ACTIVE/REVOKED |
| `Alias` | id, teamId, label, emoji | Набор без чужих персонажей и обидных имён |
| `AliasAssignment` | aliasId, membershipId, encryptedUserId, keyVersion | Связка шифруется AES-256-GCM, отдельный ключ |
| `Consent` | userId, docVersion, docHash, grantedAt, revokedAt, ip, userAgent | ФТ-02, отзыв → каскадное удаление |
| `SurveyTemplate` | id, version, directionSet | Версия методики обязательна |
| `Question` | id, templateId, direction, order, text, reverseScored | 12 вопросов, 3 направления |
| `SurveyCycle` | id, teamId, templateId, startsAt, windowEndsAt, status | Окно 3 рабочих дня |
| `Submission` | id, cycleId, membershipId, aliasId, startedAt, submittedAt, status | Псевдоним — единственная видимая связь |
| `Answer` | submissionId, questionId, value | 1–5, автосохранение |
| `Score` | submissionId, direction, rawScore, normalized, color | Только сервер |
| `Interpretation` | direction, minScore, maxScore, text, version | Проверено психологом |
| `Recommendation` | ownerType, ownerId, payload, model, promptVersion, feedback | JSON по схеме |
| `LeaderStep` | cycleId, direction, text, doneAt, feedback | 3 шага на неделю |
| `LeaderRating` | cycleId, direction, avgScore, answersCount | Только среднее при 4+ |
| `HelpSignal` | membershipId, aliasId, withName, reason, createdAt, status | Имя только по выбору сотрудника |
| `Notification` | userId, type, channel, payload, sentAt, readAt | Отключаемо |
| `AuditLog` | event, actorId, entity, meta, createdAt | Без ПДн и ответов |
| `LlmLog` | requestHash, promptVersion, response, createdAt | TTL 30 дней, без идентификаторов |

## 4. Инварианты приватности (главное)

1. **Разрыв связки.** В контексте руководителя запрещён join `Membership → User`. Читающие модели руководителя возвращают `LeaderMemberView { aliasLabel, color, direction }` без `userId` и `email`. Реализуется отдельными репозиториями, а не флагами в общем запросе.
2. **Шифрование связки.** `AliasAssignment.encryptedUserId` расшифровывается только сервисом уведомлений/поддержки, не в запросах руководителя. Ключ в env/KMS, версия ключа в записи.
3. **Порог 4+.** Любой агрегат и цвет по псевдониму считается только при `submittedCount >= 4`, иначе `INSUFFICIENT_DATA` — без частичных подсказок.
4. **Блок «Я и руководитель» вне личного цвета.** Личный цвет = только направления «Я и задачи» и «Я и команда». Средние по руководителю — отдельный агрегат.
5. **Руководитель не входит в цвет команды.** Его submission помечается `isLeaderSelf = true` и исключается из агрегатов.
6. **LLM не видит ПДн.** На вход только баллы, коды направлений, цвет, id практик. Ни имён, ни псевдонимов, ни свободного текста.
7. **Удаление.** Отзыв согласия/удаление аккаунта удаляет `Answer`, `Submission`, `Score`, `Recommendation`, `HelpSignal`, `Notification`, обнуляет `User`; агрегаты пересчитываются.

## 5. Логика скоринга и светофора

```
score(direction) = mean(values по вопросам направления, reverse -> 6 - value)
normalized = (score - 1) / 4 * 100
color:
  green  при score >= 3.5
  yellow при 2.5 <= score < 3.5
  red    при score < 2.5
teamColor = цвет по среднему score команды по всем направлениям
weakestDirection = направление с минимальным средним score
```

- Пороги 3.5 / 2.5 — параметры конфигурации, не константы в коде.
- Цвет команды — агрегат баллов, а не «среднее цветов».
- `calculateScores` — чистая функция, покрыта unit-тестами: границы 2.5/3.5, обратные вопросы, неполные ответы, порог 4.

## 6. Контур LLM

```mermaid
sequenceDiagram
    participant S as Сотрудник
    participant A as Приложение
    participant DB as PostgreSQL
    participant Q as Очередь pg-boss
    participant M as LLM провайдер

    S->>A: Отправить ответы
    A->>DB: Ответы, баллы, цвет в транзакции
    A->>Q: Задача generate_recommendations
    Q->>DB: Баллы, коды направлений, id практик
    Q->>M: Запрос по системному промпту
    M-->>Q: JSON по схеме
    Q->>Q: Валидация zod и правила запретов
    alt Валидно
        Q->>DB: Сохранить рекомендации
    else Ошибка или таймаут
        Q->>DB: Фолбэк из библиотеки практик
    end
    A-->>S: Результат и 2–3 совета
```

- `LlmProvider` — интерфейс с методами `generateEmployeeAdvice` и `generateLeaderSteps`; реализация под российского провайдера, плюс `FakeProvider` для тестов.
- Системный промпт и запреты — из ТЗ, хранится версионированным файлом в `src/server/llm/prompts/`.
- Выход валидируется zod-схемой: 2–3 совета, каждый привязан к `direction` и `practiceId`.
- Пост-фильтр запрещает: диагнозы, лекарства, обещание снижения нагрузки, поиск автора псевдонима, санкции.
- Журнал 30 дней без идентификаторов, TTL-очистка джобой.
- Оценка «полезно / нет» пишется в `Recommendation.feedback`.

## 7. Эпики и задачи

### E0. Фундамент
- Конвертировать брендбук, заполнить `refer/design_rules.md` токенами (цвета, шрифты, радиусы, отступы, тени).
- Инициализировать Next.js 15 + TS + Tailwind, ESLint/Prettier, `.env.example`.
- Prisma + PostgreSQL, первая миграция, seed вопросов и интерпретаций.
- Базовый layout, UI-kit, мобильный брейкпоинт, healthcheck, CI (lint + typecheck + unit).

### E1. Аутентификация и доступ
- OTP-вход (ФТ-01): хеш кода, TTL, лимиты попыток и отправок.
- Сессии в httpOnly cookie, роли LEADER/MEMBER, middleware.
- `core/access/policy.ts` + consent gate: без согласия опросы недоступны.

### E2. Согласие и прозрачность
- Экран «Кто что видит» до согласия и в профиле (ФТ-03, С-1).
- Отдельный документ согласия с версией и хешем (ФТ-02, С-2).
- Отзыв в два нажатия и удаление аккаунта с каскадом (ФТ-04).

### E3. Команда и псевдонимы
- Создание команды, название, набор псевдонимов, частота (ФТ-05, Р-1).
- Ссылка-приглашение, список приглашённых/принявших, старт после 1 принятого.
- Случайное назначение псевдонима, шифрование связки (ФТ-06).
- Наборы псевдонимов: свои нейтральные названия без чужих персонажей.

### E4. Опросы
- Шаблон 12 вопросов и версионирование.
- Циклы по расписанию WEEK/BIWEEK/MONTH, окно 3 рабочих дня (ФТ-08).
- Пошаговый мобильный UI, один вопрос на экран, прогресс (С-3).
- Автосохранение и продолжение с места (ФТ-10).

### E5. Скоринг, светофор, интерпретации
- `calculateScores` + `colorFor` + `aggregateTeam` + unit-тесты (ФТ-11, ФТ-16).
- Контент интерпретаций по диапазонам (ФТ-12).
- Личный результат: цвет, три направления, текст без диагнозов (С-4).
- Агрегаты руководителя при 4+ (ФТ-07, ФТ-17), блок «Я и руководитель» (ФТ-19).
- Экран состояния руководителя без блока оценки руководителя (ФТ-18).

### E6. Рекомендации LLM
- Библиотека практик с id и привязкой к направлению.
- `LlmProvider` + российский провайдер + `FakeProvider`.
- Промпт, zod-схема, пост-фильтр, фолбэк (ФТ-13).
- 3 шага руководителю по цвету и слабому направлению, отметки «сделал»/«полезно» (ФТ-14).
- Журнал 30 дней и TTL-очистка.

### E7. Кабинет руководителя
- Светофор команды, alias-цвета, слабое направление, число ответивших (Р-2).
- Средняя оценка руководителя только при 4+ (Р-5).
- Уведомление при переходе в жёлтый/красный не чаще раза за цикл (Р-3).

### E8. Сигнал «нужна помощь»
- Кнопка на экране результата, выбор «под псевдонимом / с именем», причина (ФТ-20, С-6).
- Уведомление руководителю + сценарий первого разговора (Р-6).
- При красном — контакты бесплатной психологической помощи (ФТ-15).

### E9. Уведомления
- Каналы Email и Telegram, шаблоны, настройки отключения (ФТ-21).
- Новый опрос, напоминание через 2 дня, смена цвета, сигнал помощи (С-8).

### E10. Приватность, 152-ФЗ, безопасность
- Шифрование identity, ротация ключа, аудит без ПДн.
- Rate limit, CSRF, проверка прав на каждом действии.
- Тесты приватности: leader-DTO не содержит `userId/email`; при 3 ответах нет цветов.
- Политика обработки, текст согласия, уведомление Роскомнадзора (юридическая проверка).

### E11. Тестирование и пилот
- Playwright: путь сотрудника и путь руководителя от приглашения до советов.
- Метрики пилота: доля прошедших 70%+, медиана 5 мин, «полезно» 60%+, минимум 1 шаг у руководителя, ноль сопоставлений псевдонимов.
- Скрипты интервью, сбор правок, повторная проверка.

### E12. Деплой и эксплуатация
- Сервер в РФ, домен, TLS, переменные окружения, миграции в деплое.
- Worker и cron: циклы, напоминания, закрытие окон, TTL логов.
- Бэкапы БД, логи, healthcheck, алерты, инструкция по восстановлению.

## 8. Открытые вопросы (решения по умолчанию уже есть)

| Вопрос | Решение в MVP |
|---|---|
| Частота опроса | Настройка, по умолчанию раз в месяц |
| Наборы псевдонимов | Свои нейтральные, без чужих персонажей |
| Постоянство псевдонима | Постоянный |
| Методика выгорания | Только своя пульс-анкета |
| Провайдер LLM | Российский, договор без обучения на данных |
| Канал уведомлений | Почта, Telegram как альтернатива |
| Контент | Интерпретации, практики, сценарий разговора — до пилота |
| Юридическая проверка | До пилота с реальными командами |

## 9. Definition of Done для задач

- Требование ФТ/история связаны в описании задачи.
- Unit-тесты домена и тест приватности для leader-контекста.
- Мобильный вид проверен на 375px.
- Нет ПДн в логах и в LLM-запросах.
- Обновлены seed-данные и миграции.
- Пройдены lint, typecheck, unit, e2e smoke.
