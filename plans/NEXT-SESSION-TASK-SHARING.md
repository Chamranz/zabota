# Промпт для отдельной задачи: исправление открытости профилей и порогов

Скопировать целиком в новое окно. Начать в режиме **💻 Code**. Это точечная задача поверх задач 1–17 и задач A/B. Меняем логику шаринга/порогов и соответствующий UI; дизайн главной/логотипы/хедер **не трогаем**.

---

Ты — ведущий инженер проекта «Забота.» (MVP саморефлексии команды). Нужно исправить четыре связанные проблемы с открытостью профилей и порогами агрегатов.

## 0. Обязательное чтение
1. [`plans/HANDOVER.md`](HANDOVER.md) — разделы 10.2–10.6, правила приватности (раздел 13).
2. [`plans/implementation-rules.md`](implementation-rules.md) — слои, приватность, тесты, стоп-сигналы.
3. [`src/core/scoring/config.ts`](../src/core/scoring/config.ts) — `DEFAULT_SCORING_CONFIG.minRespondents` (сейчас 4).
4. [`src/core/team/rules.ts`](../src/core/team/rules.ts) — `TEAM_MIN_MEMBERS` (сейчас 1), `teamReadiness`.
5. [`src/db/instrument/leader-repository.ts`](../src/db/instrument/leader-repository.ts) — `findSharedProfiles` (требует share=true И COMPLETED-попытку по конкретной методике).
6. [`src/db/instrument/repository.ts`](../src/db/instrument/repository.ts) — `findShareableInstrumentIds`, `setSharesForInstruments`, `upsertShare`, `findSharesForUser`.
7. [`src/server/instruments/service.ts`](../src/server/instruments/service.ts) — `getLeaderRoleMap`, `getLeaderTeamProfile`, `getLeaderTeamRoles`, `getAccountSharing`, `setAccountSharing`, `setInstrumentShare`.
8. [`src/core/instruments/leader-view.ts`](../src/core/instruments/leader-view.ts) — `buildTeamRoleMap`, `buildTeamProfileView` (порог `minRespondents`).
9. [`src/app/profile/page.tsx`](../src/app/profile/page.tsx) — рендер `AccountShareToggle` (без проверки роли).
10. [`src/components/instruments/account-share-toggle.tsx`](../src/components/instruments/account-share-toggle.tsx), [`share-toggle.tsx`](../src/components/instruments/share-toggle.tsx).
11. [`src/app/leader/page.tsx`](../src/app/leader/page.tsx) — секции карты ролей / профиля команды / командных ролей.
12. [`src/server/auth/actor.ts`](../src/server/auth/actor.ts) — `getActorContext` (роль из `Membership`).

## 1. Проблемы и что исправить

### P1. Сотрудник открывает профиль, но руководитель всё равно видит «никто не открыл»
**Причина.** Руководитель читает только агрегаты по одной методике: [`findSharedProfiles`](../src/db/instrument/leader-repository.ts:32) требует `InstrumentShare.sharedWithLeader=true` **и** завершённую (`COMPLETED`) попытку именно по `BIG_FIVE` (карта ролей/профиль команды) или `TEAM_ROLES` (командные роли). Bulk-переключатель [`setSharesForInstruments`](../src/db/instrument/repository.ts:323) ставит share для всех `SELF_OR_SHARED`-методик независимо от того, прошёл ли их сотрудник. Если сотрудник не завершил нужную методику — у руководителя 0 профилей. additionally порог агрегата 4 при малой команде всегда даёт `INSUFFICIENT_DATA`.

**Исправить:**
- Сделать «открытость профиля» осмысленной per-member: добавить руководителю раздел **«Открытые профили участников»** — список участников, которые сами открыли профиль (share=true), под псевдонимом (+emoji), с их завершёнными результатами по открытым методикам (оси/баллы/интерпретации). Только те, кто открыл; только завершённые попытки; только псевдоним, без имён/почты; без join `Membership → User`. Исключить самого руководителя.
- Bulk-открытие должно отражать реально открытые (завершённые) результаты. Если у сотрудника нет завершённых `SELF_OR_SHARED`-методик — в UI профиля показать понятную подсказку «пройди тесты, чтобы руководитель увидел профиль», а не молчаливый успех.
- Проверить и устранить рассинхрон: после `setAccountSharing(true)` руководитель должен видеть участника в «Открытых профилях» (при наличии завершённых методик). Покрыть интеграционным тестом.

### P2. Снизить минимумы до 2
- **Минимум открытых профилей для агрегатов руководителю** (карта ролей, психологический профиль команды, командные роли): сейчас `DEFAULT_SCORING_CONFIG.minRespondents = 4` ([`config.ts`](../src/core/scoring/config.ts)). Снизить до **2**.
- **Минимум принятых приглашений** для готовности/запуска: сейчас `TEAM_MIN_MEMBERS = 1` ([`rules.ts`](../src/core/team/rules.ts)). Привести к **2** (введи отдельную константу готовности, если `TEAM_MIN_MEMBERS` используется и для валидации размера команды — не сломай `isValidTeamSize`/`canAcceptMember`).
- **ВАЖНО (осознанное изменение инварианта).** Порог «агрегаты только при 4+» — зафиксированный инвариант приватности. Заказчик явно просит 2. Это **намеренное продуктовое решение**: обнови [`refer/design_rules.md`](../refer/design_rules.md), [`plans/implementation-rules.md`](implementation-rules.md), [`plans/HANDOVER.md`](HANDOVER.md) и все тесты, которые проверяют порог 4 (unit + интеграционные). Если снижение `minRespondents` затрагивает и светофор команды/среднюю оценку/шаги — реши осознанно: либо общий порог 2, либо отдельный порог для открытых профилей (2) при сохранении светофора. Зафиксируй выбранное решение в HANDOVER. Не оставляй тесты, утверждающие старый порог.

### P3. Руководитель не должен открывать профиль «руководителю»
**Причина.** [`profile/page.tsx`](../src/app/profile/page.tsx) рендерит `AccountShareToggle` для всех, без проверки роли; [`setAccountSharing`](../src/server/instruments/service.ts) и `setInstrumentShare` не проверяют роль.

**Исправить:**
- UI: показывать `AccountShareToggle` (и per-instrument `ShareToggle`) **только сотруднику** (`Membership.role === MEMBER`). Для руководителя блок скрыть/заменить пояснением.
- Сервер: в `setAccountSharing`/`setInstrumentShare` добавить role-guard — руководителю возвращать отказ (`FORBIDDEN`/`NOT_APPLICABLE`), не писать share. Проверять через `getActorContext`.
- Покрыть тестом: руководитель не может открыть/закрыть шаринг; сотрудник может.

### P4. Открытый профиль сотрудника → руководитель видит информацию о нём
Реализуется в P1 (раздел «Открытые профили участников»). Требования:
- Только участники с `sharedWithLeader=true` и завершёнными попытками.
- Только псевдоним (+emoji), без `userId`/`email`/`membershipId` в DTO.
- Показывать результаты по открытым методикам (оси, нормализованный балл, интерпретация), без диагнозов.
- Доступ только руководителю своей команды (`policy`), не сотруднику и не чужой команде.
- Не смешивать с агрегатами: per-member вид не требует порога 2/4 (это добровольно открытый профиль), агрегаты — по порогу из P2.

## 2. Границы
- Можно: `src/core/*`, `src/db/*`, `src/server/*`, `src/app/*`, `src/components/instruments/*`, `src/content/instruments/texts.ts`, тесты, `refer/*`, `plans/*`.
- Нельзя: дизайн главной/логотипы/дуги/хедер (задача B); возврат к `next/font/google`; изменение схемы Prisma без необходимости (шаринг уже хранится в `InstrumentShare` — схема не требует изменений).

## 3. Инварианты (кроме осознанного P2)
- Leader никогда не получает join `Membership → User`; только `Alias` и обезличенные данные.
- В DTO/логах нет `userId`/`email`/`membershipId`/ответов.
- LLM без ПДн; баллы считает сервер.
- Статус светофора всегда словом; тач-цели ≥44px; 375px; контраст AA; `prefers-reduced-motion`.

## 4. Тесты (минимум)
- Unit: порог агрегатов 2 (карта ролей/профиль/роли), готовность команды 2, role-guard шаринга, per-member вид открытых профилей (только share=true, только COMPLETED, без ПДн).
- Интеграционные (`RUN_DB_TESTS=1`): сотрудник открыл профиль → руководитель видит его в «Открытых профилях»; руководитель не может шарить; закрытие профиля убирает участника; порог 2 для агрегатов; отказ чужой команде/сотруднику.
- Обновить существующие тесты, проверяющие порог 4.

## 5. Проверки (из корня воркспейса, `cd` запрещён)
```bash
PATH="/home/kamran/.nvm/versions/node/v24.20.0/bin:$PATH" npm run typecheck
PATH="/home/kamran/.nvm/versions/node/v24.20.0/bin:$PATH" npm run lint
PATH="/home/kamran/.nvm/versions/node/v24.20.0/bin:$PATH" npm test
RUN_DB_TESTS=1 PATH="/home/kamran/.nvm/versions/node/v24.20.0/bin:$PATH" npm test
curl -s http://localhost:3000/api/health
```
`npm run build` — только если готов после него перезапустить дев-сервер; перезапуск: `pkill -f "next[ -]dev"`, затем `npm run dev`.

## 6. По завершении
Обнови [`plans/HANDOVER.md`](HANDOVER.md) (новый раздел с описанием исправлений и осознанным снижением порога до 2), [`refer/design_rules.md`](../refer/design_rules.md) и [`plans/implementation-rules.md`](implementation-rules.md) в части порога агрегатов. Опиши, что осталось за рамками.
