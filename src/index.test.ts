import { describe, it, expect } from "bun:test";
import discordTransport from "./index";

describe("pino-discord-transport", () => {
  it("exports a function", () => {
    expect(typeof discordTransport).toBe("function");
  });

  it("throws without webhookURL", () => {
    expect(() => discordTransport({ webhookURL: "" })).toThrow("webhookURL is missing");
  });
});
