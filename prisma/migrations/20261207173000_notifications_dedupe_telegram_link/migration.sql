-- AlterTable
-- Ключ дедупликации уведомления: <type>:<cycleId|signalId>. NULL-ключи не
-- участвуют в проверке уникальности (в Postgres NULL != NULL).
ALTER TABLE "Notification" ADD COLUMN "dedupeKey" TEXT;

-- AlterTable
-- Одноразовый код привязки Telegram (deep-link) и срок его жизни.
ALTER TABLE "NotificationPreference" ADD COLUMN "telegramLinkCode" TEXT;
ALTER TABLE "NotificationPreference" ADD COLUMN "telegramLinkCodeExpiresAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Notification_userId_type_dedupeKey_key"
    ON "Notification"("userId", "type", "dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_telegramLinkCode_key"
    ON "NotificationPreference"("telegramLinkCode");
