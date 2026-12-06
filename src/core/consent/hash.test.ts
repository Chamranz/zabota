import { describe, expect, it } from "vitest";
import { CONSENT_SECTIONS, CONSENT_TEXT, CONSENT_VERSION } from "@/content/consent";
import { hashConsentDocument, hashIp, sha256Hex } from "./hash";

describe("хеш документа согласия", () => {
  it("детерминирован и имеет длину SHA-256", () => {
    const hash = hashConsentDocument(CONSENT_TEXT);
    expect(hash).toBe(hashConsentDocument(CONSENT_TEXT));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("меняется при изменении текста", () => {
    expect(hashConsentDocument(`${CONSENT_TEXT} `)).not.toBe(hashConsentDocument(CONSENT_TEXT));
  });

  it("текст содержит версию и все разделы", () => {
    expect(CONSENT_TEXT).toContain(CONSENT_VERSION);
    for (const section of CONSENT_SECTIONS) {
      expect(CONSENT_TEXT).toContain(section.heading);
    }
  });
});

describe("хеш IP-адреса", () => {
  it("не содержит открытый IP и зависит от соли", () => {
    const ip = "203.0.113.7";
    const hash = hashIp(ip, "pepper-one");

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(ip);
    expect(hashIp(ip, "pepper-two")).not.toBe(hash);
  });

  it("совпадает с обычным sha256 от соли и IP", () => {
    expect(hashIp("203.0.113.7", "pepper")).toBe(sha256Hex("pepper:203.0.113.7"));
  });
});
