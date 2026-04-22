# whatsapp-status-bot

Stealth WhatsApp status viewer that auto-reacts with a ❤️ (or any emoji you pick).

- **Stealth view** — receives and decodes every contact's status locally but never sends a "viewed" receipt, so your name never shows up in the uploader's viewer list.
- **Auto-like** — reacts to each new status with a configurable emoji.
- **Resilient** — persists auth, auto-reconnects on drops, deduplicates statuses so you never double-react.

> ⚠️ **Read this first.** This uses Baileys, an unofficial reverse-engineered WhatsApp Web client. It violates WhatsApp's Terms of Service and WhatsApp does ban numbers that run bots. **Pair with a secondary / burner number, never your primary one.**

## Requirements

- Node.js ≥ 18
- A WhatsApp account on a phone you can scan a QR code from

## Setup

```bash
npm install
cp .env.example .env   # tweak settings if you like
npm start
```

On first run a QR code prints in the terminal. On your phone:

1. Open WhatsApp → **Settings** → **Linked Devices** → **Link a Device**
2. Scan the QR

Credentials persist under `./auth/`, so subsequent runs skip the QR.

## Config

All options are env vars (see [`.env.example`](./.env.example)):

| Variable | Default | Description |
| --- | --- | --- |
| `STATUS_LIKE_EMOJI` | `❤️` | Emoji sent as the reaction. |
| `LIKE_ENABLED` | `true` | Set `false` to stealth-view only, no reaction. |
| `REACT_DELAY_MS` | `1500` | Delay before reacting, to look less bot-like. |
| `AUTH_DIR` | `./auth` | Where Baileys stores session creds. |
| `LOG_LEVEL` | `warn` | Baileys internal log verbosity. |

## How the stealth works

WhatsApp only marks a status as "viewed" when the client sends a read receipt
(`sock.readMessages([...])` in Baileys). This bot intentionally **never** calls
that method on status messages — it simply receives and decrypts the payload
locally. The uploader therefore never sees your number in their viewer list.

`markOnlineOnConnect` is also disabled so the bot never flips your presence to
"online" while running.

## Running it 24/7

Any process manager works — examples:

```bash
# pm2
npm i -g pm2 && pm2 start index.js --name wa-status-bot

# systemd (user unit)
# create ~/.config/systemd/user/wa-status-bot.service pointing at `node index.js`

# docker
# mount ./auth as a volume so creds persist between containers
```

## Unpairing

Delete `./auth` and restart. You can also revoke the session from your phone
under **Linked Devices**.
