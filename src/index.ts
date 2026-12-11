import build from "pino-abstract-transport";

export interface DiscordTransportOptions {
  webhookURL: string;
  threadId?: string;
  excludeFields?: string[];
}

interface DiscordEmbedField {
  name: string;
  value: string;
}

interface DiscordEmbed {
  color?: number;
  title?: string;
  fields?: DiscordEmbedField[];
  timestamp?: string;
  footer?: { text: string };
}

interface DiscordWebhookPayload {
  content?: string;
  embeds: DiscordEmbed[];
}

const embedColors: Record<number, number> = {
  10: 0xc100ff, // trace
  20: 0xc100ff, // debug
  30: 0x8be836, // info
  40: 0xffc142, // warn
  50: 0xe83938, // error
  60: 0xe83938, // fatal
};

// https://discord.com/developers/docs/resources/message#embed-object-embed-limits
const MAX_TITLE = 256;
const MAX_FIELD_VALUE = 1024;
const MAX_FIELD_NAME = 256;
const MAX_FIELDS = 25;
const MAX_CONTENT = 4000;

const trim = (str: string, max: number): string => {
  return str.length > max ? `${str.slice(0, max - 3)}...` : str;
};

const codeBlock = (lang: string, content: string): string => {
  return `\`\`\`${lang}\n${content}\n\`\`\``;
};

function buildWebhookUrl(webhookURL: string, threadId?: string): string {
  const url = new URL(webhookURL);
  if (threadId) {
    url.searchParams.set("thread_id", threadId);
  }
  return url.toString();
}

async function sendWebhook(
  url: string,
  payload: DiscordWebhookPayload,
  attachment?: { name: string; content: string },
): Promise<void> {
  let response: Response;

  if (attachment) {
    const form = new FormData();
    form.append("payload_json", JSON.stringify(payload));
    form.append(
      "files[0]",
      new Blob([attachment.content], { type: "text/plain" }),
      attachment.name,
    );
    response = await fetch(url, {
      method: "POST",
      body: form,
    });
  } else {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `Discord webhook failed with ${response.status}: ${text || response.statusText}`,
    );
  }
}

function discordTransport(options: DiscordTransportOptions) {
  if (!options.webhookURL) {
    throw new Error("The required option: webhookURL is missing.");
  }

  const targetUrl = buildWebhookUrl(options.webhookURL, options.threadId);

  return build(async function (source) {
    for await (const message of source) {
      const { msg, err, time, level, ...rest } = message;

      const fields: DiscordEmbedField[] = Object.entries(rest as Record<string, unknown>)
        .filter(([name]) => !options.excludeFields?.includes(name))
        .map(([name, value]) => ({
          name: trim(name.charAt(0).toUpperCase() + name.slice(1), MAX_FIELD_NAME),
          value: trim(String(value), MAX_FIELD_VALUE),
        }));

      const fieldsExceedingLimit = fields.length > MAX_FIELDS;

      const parsedTime =
        typeof time === "number" || typeof time === "string" ? new Date(time) : null;

      const embed: DiscordEmbed = {
        color: typeof level === "number" ? embedColors[level] : undefined,
        title: trim(String(msg), MAX_TITLE),
        fields: fieldsExceedingLimit ? fields.slice(0, MAX_FIELDS) : fields,
        timestamp:
          parsedTime && !Number.isNaN(parsedTime.getTime()) ? parsedTime.toISOString() : undefined,
      };

      if (fieldsExceedingLimit) {
        embed.footer = {
          text: `Some fields have been excluded from the log. The maximum allowed is ${MAX_FIELDS} fields.`,
        };
      }

      let content: string | undefined;
      let attachment: { name: string; content: string } | undefined;

      const errorStack =
        err && typeof (err as { stack?: unknown }).stack === "string"
          ? (err as { stack: string }).stack
          : undefined;

      if (level === 50 && errorStack) {
        if (errorStack.length > MAX_CONTENT) {
          attachment = {
            name: "error.txt",
            content: errorStack,
          };
        } else {
          content = codeBlock("js", errorStack);
        }
      }

      const payload: DiscordWebhookPayload = {
        embeds: [embed],
      };

      if (content !== undefined) {
        payload.content = content;
      }

      await sendWebhook(targetUrl, payload, attachment).catch((error: unknown) => {
        console.error("[DISCORD_TRANSPORT] Send failed:", error);
      });
    }
  });
}

export default discordTransport;
