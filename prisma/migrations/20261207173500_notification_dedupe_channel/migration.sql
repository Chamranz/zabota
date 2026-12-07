-- Дедупликация уведомлений — на канал: один и тот же триггер (тип + ключ)
-- может уйти и в Email, и в Telegram, но не повторяется внутри канала.
DROP INDEX "Notification_userId_type_dedupeKey_key";

-- CreateIndex
CREATE UNIQUE INDEX "Notification_userId_type_channel_dedupeKey_key"
    ON "Notification"("userId", "type", "channel", "dedupeKey");
