-- Один активный цикл на команду.
-- Prisma не умеет описывать частичные индексы в schema.prisma, поэтому индекс
-- живёт только в этой миграции. При будущих `prisma migrate dev --create-only`
-- строку DROP INDEX для него удалять вручную.
CREATE UNIQUE INDEX "SurveyCycle_teamId_active_key"
    ON "SurveyCycle" ("teamId")
    WHERE "status" = 'ACTIVE';
