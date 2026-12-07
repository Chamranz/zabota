import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMailFrom, RuSenderApiEmailSender } from "./email";

describe("parseMailFrom", () => {
  it("разбирает «Имя <email>»", () => {
    expect(parseMailFrom("Забота <no-reply@example.ru>")).toEqual({
      email: "no-reply@example.ru",
      name: "Забота",
    });
  });

  it("разбирает голый адрес", () => {
    expect(parseMailFrom("no-reply@example.ru")).toEqual({ email: "no-reply@example.ru" });
  });

  it("снимает кавычки в имени", () => {
    expect(parseMailFrom('"Забота." <no-reply@zzabota.space>')).toEqual({
      email: "no-reply@zzabota.space",
      name: "Забота.",
    });
  });
});

describe("RuSenderApiEmailSender", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function mockFetch(response: Response) {
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock.mockResolvedValue(response);
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  it("отправляет письмо через публичный API RuSender", async () => {
    const fetchMock = mockFetch(
      new Response(JSON.stringify({ ok: true, data: { id: "email-1" } }), { status: 202 }),
    );

    const sender = new RuSenderApiEmailSender({
      apiKey: "rs_test_token",
      baseUrl: "https://api.rusender.ru/api",
      from: { email: "no-reply@zzabota.space", name: "Забота" },
      keyId: 25936,
      timeoutMs: 1000,
    });

    await sender.send({ to: "user@example.com", subject: "Код входа", text: "Твой код: 123456" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = fetchMock.mock.calls[0]![0];
    const init = fetchMock.mock.calls[0]![1]!;

    expect(url).toBe("https://api.rusender.ru/api/v1/public/emails");
    expect(init.method).toBe("POST");

    const headers = init.headers as unknown as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer rs_test_token");
    expect(headers["Content-Type"]).toBe("application/json");
    expect(typeof headers["Idempotency-Key"]).toBe("string");

    const body = JSON.parse(init.body as unknown as string) as {
      data: { from: unknown; to: unknown; subject: string; text: string; keyId: number };
    };
    expect(body.data.from).toEqual({ email: "no-reply@zzabota.space", name: "Забота" });
    expect(body.data.to).toEqual({ email: "user@example.com" });
    expect(body.data.subject).toBe("Код входа");
    expect(body.data.text).toBe("Твой код: 123456");
    expect(body.data.keyId).toBe(25936);
  });

  it("не отправляет keyId, если он не задан", async () => {
    const fetchMock = mockFetch(new Response("{}", { status: 202 }));

    const sender = new RuSenderApiEmailSender({
      apiKey: "k",
      baseUrl: "https://api.rusender.ru/api",
      from: { email: "no-reply@zzabota.space" },
      timeoutMs: 1000,
    });

    await sender.send({ to: "user@example.com", subject: "s", text: "t" });

    const init = fetchMock.mock.calls[0]![1]!;
    const body = JSON.parse(init.body as unknown as string) as { data: Record<string, unknown> };
    expect(body.data).not.toHaveProperty("keyId");
  });

  it("бросает ошибку с кодом провайдера и без ПДн", async () => {
    mockFetch(
      new Response(
        JSON.stringify({
          ok: false,
          error: { code: "SENDER_DOMAIN_MISMATCH", message: "domain mismatch" },
        }),
        { status: 422 },
      ),
    );

    const sender = new RuSenderApiEmailSender({
      apiKey: "k",
      baseUrl: "https://api.rusender.ru/api",
      from: { email: "no-reply@zzabota.space" },
      timeoutMs: 1000,
    });

    await expect(
      sender.send({ to: "user@example.com", subject: "s", text: "t" }),
    ).rejects.toThrow(/SENDER_DOMAIN_MISMATCH/);
  });
});
