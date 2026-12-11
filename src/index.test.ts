import { afterEach, describe, expect, it, mock } from "bun:test";
import discordTransport from "./index";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

async function writeLogAndClose(
  stream: ReturnType<typeof discordTransport>,
  log: Record<string, unknown>,
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    stream.once("error", reject);
    stream.once("close", () => resolve());
    stream.write(`${JSON.stringify(log)}\n`);
    stream.end();
  });
}

describe("pino-discord-transport", () => {
  it("exports a function", () => {
    expect(typeof discordTransport).toBe("function");
  });

  it("throws without webhookURL", () => {
    expect(() => discordTransport({ webhookURL: "" })).toThrow("webhookURL is missing");
  });

  it("sends embed payload and respects excludeFields and threadId", async () => {
    let calledUrl = "";
    let calledInit: RequestInit | undefined;

    globalThis.fetch = mock((input: string | URL | Request, init?: RequestInit) => {
      calledUrl =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calledInit = init;
      return Promise.resolve(new Response(null, { status: 204 }));
    }) as unknown as typeof fetch;

    const stream = discordTransport({
      webhookURL: "https://discord.com/api/webhooks/123/abc",
      threadId: "999",
      excludeFields: ["pid", "hostname"],
    });

    await writeLogAndClose(stream, {
      level: 40,
      time: 1700000000000,
      pid: 42,
      hostname: "localhost",
      userId: "u1",
      msg: "High latency detected",
    });

    expect(calledUrl).toBe("https://discord.com/api/webhooks/123/abc?thread_id=999");
    expect(calledInit?.method).toBe("POST");
    expect(typeof calledInit?.body).toBe("string");

    const body = JSON.parse(calledInit?.body as string) as {
      embeds: Array<{
        color?: number;
        title?: string;
        fields?: Array<{ name: string; value: string }>;
        timestamp?: string;
      }>;
    };

    expect(body.embeds).toHaveLength(1);
    expect(body.embeds[0]?.color).toBe(0xffc142);
    expect(body.embeds[0]?.title).toBe("High latency detected");
    expect(body.embeds[0]?.fields).toEqual([{ name: "UserId", value: "u1" }]);
    expect(body.embeds[0]?.timestamp).toBe(new Date(1700000000000).toISOString());
  });

  it("attaches error.txt via FormData when error stack exceeds 4000 chars", async () => {
    let receivedBody: RequestInit["body"];

    globalThis.fetch = mock((_input: string | URL | Request, init?: RequestInit) => {
      receivedBody = init?.body;
      return Promise.resolve(new Response(null, { status: 204 }));
    }) as unknown as typeof fetch;

    const stream = discordTransport({
      webhookURL: "https://discord.com/api/webhooks/123/abc",
    });

    const longStack = `Error: boom\n${"a".repeat(4050)}`;
    await writeLogAndClose(stream, {
      level: 50,
      time: 1700000000000,
      msg: "Unhandled error",
      err: { stack: longStack },
    });

    expect(receivedBody).toBeInstanceOf(FormData);
    const form = receivedBody as FormData;
    const file = form.get("files[0]");
    expect(file).toBeInstanceOf(Blob);
    expect(await (file as Blob).text()).toBe(longStack);
  });
});
