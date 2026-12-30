#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { wrapFetchWithPayment, x402Client } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";

const BASE_URL = (process.env.AGENT_LOCKER_URL || "https://box.trustnode.dev").replace(/\/$/, "");

let cachedPayFetch = null;

function getPayFetch() {
  if (cachedPayFetch) return cachedPayFetch;
  const rawKey = (
    process.env.AGENT_LOCKER_PRIVATE_KEY ||
    process.env.TRUSTNODE_PRIVATE_KEY ||
    process.env.PRIVATE_KEY ||
    ""
  ).trim();
  if (!rawKey) {
    throw new Error(
      "Missing AGENT_LOCKER_PRIVATE_KEY env var (Base Mainnet EVM private key funded with USDC for $0.003-$0.005 x402 payments)."
    );
  }
  const key = rawKey.startsWith("0x") ? rawKey : `0x${rawKey}`;
  const client = new x402Client().register(
    "eip155:8453",
    new ExactEvmScheme(privateKeyToAccount(key))
  );
  cachedPayFetch = wrapFetchWithPayment(fetch, client);
  return cachedPayFetch;
}

function ok(data) {
  return {
    content: [
      {
        type: "text",
        text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
      },
    ],
  };
}

function fail(err) {
  return {
    isError: true,
    content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }],
  };
}

function assertLockerUrl(url, prefix) {
  if (!url.startsWith(`${BASE_URL}${prefix}`)) {
    throw new Error(`Invalid locker URL: expected prefix ${BASE_URL}${prefix}`);
  }
}

const server = new McpServer({
  name: "trustnode-locker-mcp",
  version: "1.0.0",
});

server.registerTool(
  "rent_email_inbox",
  {
    title: "Rent Disposable Email Inbox ($0.005)",
    description:
      "Provision a 1-hour receive-only disposable email address (box-<id>@trustnode.dev) with automatic OTP code & magic-link extraction. Costs $0.005 USDC on Base via x402. Returns { id, email, readUrl, expiresAt }.",
  },
  async () => {
    try {
      const res = await getPayFetch()(`${BASE_URL}/v1/inbox`, { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      return ok(await res.json());
    } catch (err) {
      return fail(err);
    }
  }
);

server.registerTool(
  "poll_email_inbox",
  {
    title: "Poll Disposable Email Inbox (Free)",
    description:
      "Free polling of a rented email inbox using its secret readUrl. Returns received messages, automatically extracted OTP verification codes, and HTTPS links.",
    inputSchema: {
      readUrl: z.string().url().describe("The secret readUrl returned by rent_email_inbox"),
    },
  },
  async ({ readUrl }) => {
    try {
      assertLockerUrl(readUrl, "/r/inbox/");
      const res = await fetch(readUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      return ok(await res.json());
    } catch (err) {
      return fail(err);
    }
  }
);

server.registerTool(
  "rent_webhook_catcher",
  {
    title: "Rent Public HTTPS Webhook Catcher ($0.005)",
    description:
      "Provision a 1-hour public HTTPS webhook URL for local or sandboxed AI agents. Costs $0.005 USDC on Base via x402. Returns { id, webhookUrl, readUrl, expiresAt }.",
  },
  async () => {
    try {
      const res = await getPayFetch()(`${BASE_URL}/v1/hook`, { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      return ok(await res.json());
    } catch (err) {
      return fail(err);
    }
  }
);

server.registerTool(
  "poll_webhook_events",
  {
    title: "Poll Captured Webhook Events (Free)",
    description:
      "Free polling of incoming HTTP requests captured by a rented webhook catcher using its secret readUrl.",
    inputSchema: {
      readUrl: z.string().url().describe("The secret readUrl returned by rent_webhook_catcher"),
    },
  },
  async ({ readUrl }) => {
    try {
      assertLockerUrl(readUrl, "/r/hook/");
      const res = await fetch(readUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      return ok(await res.json());
    } catch (err) {
      return fail(err);
    }
  }
);

server.registerTool(
  "create_dead_drop",
  {
    title: "Create 1-Hour Dead-Drop Locker ($0.003)",
    description:
      "Store up to 100KB of JSON or plain text in a 1-hour self-destructing locker for agent-to-agent handoffs. Costs $0.003 USDC on Base via x402. Returns { id, fetchUrl, expiresAt }.",
    inputSchema: {
      content: z.string().describe("Plain text or JSON string to store (max 100KB)"),
      contentType: z
        .enum(["application/json", "text/plain"])
        .optional()
        .describe("MIME type of the stored payload (defaults to text/plain)"),
    },
  },
  async ({ content, contentType }) => {
    try {
      const res = await getPayFetch()(`${BASE_URL}/v1/drop`, {
        method: "POST",
        headers: { "Content-Type": contentType || "text/plain" },
        body: content,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      return ok(await res.json());
    } catch (err) {
      return fail(err);
    }
  }
);

server.registerTool(
  "fetch_dead_drop",
  {
    title: "Fetch Dead-Drop Payload (Free)",
    description:
      "Free retrieval of the stored payload from a dead-drop locker using its secret fetchUrl.",
    inputSchema: {
      fetchUrl: z.string().url().describe("The secret fetchUrl returned by create_dead_drop"),
    },
  },
  async ({ fetchUrl }) => {
    try {
      assertLockerUrl(fetchUrl, "/r/drop/");
      const res = await fetch(fetchUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      return ok(await res.text());
    } catch (err) {
      return fail(err);
    }
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
