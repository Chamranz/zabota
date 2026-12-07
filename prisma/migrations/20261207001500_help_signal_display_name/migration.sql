-- AlterTable
ALTER TABLE "HelpSignal" ADD COLUMN "displayName" TEXT;

-- CreateIndex
-- Один активный (NEW) сигнал на участника. Частичный уникальный индекс
-- описан только здесь: Prisma schema его не выражает, при
-- `prisma migrate dev --create-only` не удалять DROP INDEX.
CREATE UNIQUE INDEX "HelpSignal_membershipId_active_key"
    ON "HelpSignal"("membershipId")
    WHERE "status" = 'NEW';
