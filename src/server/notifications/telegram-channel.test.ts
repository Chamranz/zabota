import { describe, expect, it } from "vitest";
import type { ChannelRecipient, NotificationMessage } from "./channel";
import { TelegramNotificationChannel } from "./telegram-channel";

function makeChannel(fetchImpl: typeof fetch) {
  return new TelegramNotificationChannel({
    token: "secret-token",
    baseUrl: "https://api.telegram.org",
    timeoutMs: 1000,
    fetchImpl,
  });
}

const message: NotificationMessage = {
  subject: "Тема",
  text: "Текст сообщения",
  link: "https://app.example.ru/survey",
};

const recipient: ChannelRecipient = { email: "user@example.ru", telegramChatId: "42" };

describe("TelegramNotificationChannel", () => {
  it("отправляет sendMessage с chat_id и текстом", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    await makeChannel(fetchImpl).send(recipient, message);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.telegram.org/botsecret-token/sendMessage");

    const body = JSON.parse(String(calls[0]?.init.body)) as {
      chat_id: string;
      text: string;
    };
    expect(body.chat_id).toBe("42");
    expect(body.text).toContain("Тема");
    expect(body.text).toContain("https://app.example.ru/survey");
  });

  it("не обращается к сети без chatId", async () => {
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    await makeChannel(fetchImpl).send({ email: "user@example.ru", telegramChatId: null }, message);

    expect(called).toBe(false);
  });

  it("при ошибке бросает статус без токена и chatId", async () => {
    const fetchImpl = (async () => new Response("{}", { status: 400 })) as unknown as typeof fetch;

    await expect(makeChannel(fetchImpl).send(recipient, message)).rejects.toThrow("Telegram API 400");

    await makeChannel(fetchImpl)
      .send(recipient, message)
      .catch((error: Error) => {
        expect(error.message).not.toContain("secret-token");
        expect(error.message).not.toContain("42");
      });
  });
});
