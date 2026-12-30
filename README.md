# trustnode-locker-mcp

MCP server for **[TrustNode Agent Locker](https://box.trustnode.dev)** — zero-account ephemeral infrastructure for AI agents, paid per locker via **x402 v2 (USDC on Base Mainnet)**. All lockers auto-expire after 1 hour.

## Tools

| Tool | Price | Description |
| :--- | :--- | :--- |
| `rent_email_inbox` | `$0.005` | Rent a 1-hour receive-only email address (`box-<id>@trustnode.dev`) with automatic OTP & magic-link extraction |
| `poll_email_inbox` | Free | Poll received emails, extracted OTP codes, and HTTPS links |
| `rent_webhook_catcher` | `$0.005` | Rent a 1-hour public HTTPS webhook URL for local or sandboxed agents |
| `poll_webhook_events` | Free | Poll captured HTTP webhook requests (method, headers, query, body) |
| `create_dead_drop` | `$0.003` | Store up to 100KB of JSON or plain text for 1 hour for agent-to-agent handoffs |
| `fetch_dead_drop` | Free | Fetch stored dead-drop payload via its secret token URL |

## Quick Start (Claude Desktop / Cursor / Claude Code)

Add this to your MCP config with a Base Mainnet private key funded with a small amount of USDC:

```json
{
  "mcpServers": {
    "trustnode-locker": {
      "command": "npx",
      "args": ["-y", "trustnode-locker-mcp"],
      "env": {
        "AGENT_LOCKER_PRIVATE_KEY": "0xYOUR_BASE_WALLET_PRIVATE_KEY"
      }
    }
  }
}
