-- Задача A: расширение каталога методик новыми видами инструментов.
-- Добавляем значения в enum InstrumentKind для опросников из incoming/instruments:
-- командные роли (Белбин), карьерные ориентации (Шейн), субъективное благополучие,
-- профессиональное выгорание (MBI), «свои ограничения».
-- ALTER TYPE ... ADD VALUE в PostgreSQL 12+ безопасен внутри транзакции, пока
-- новое значение не используется в той же транзакции.

-- AlterEnum
ALTER TYPE "InstrumentKind" ADD VALUE 'TEAM_ROLES';
ALTER TYPE "InstrumentKind" ADD VALUE 'CAREER_ANCHORS';
ALTER TYPE "InstrumentKind" ADD VALUE 'WELLBEING';
ALTER TYPE "InstrumentKind" ADD VALUE 'BURNOUT';
ALTER TYPE "InstrumentKind" ADD VALUE 'LIMITS';
