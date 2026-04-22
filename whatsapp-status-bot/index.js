import {
  makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason,
} from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import pino from 'pino';

const LIKE_EMOJI = process.env.STATUS_LIKE_EMOJI || '❤️';
const AUTH_DIR = process.env.AUTH_DIR || './auth';
const REACT_DELAY_MS = Number(process.env.REACT_DELAY_MS || 1500);
const LIKE_ENABLED = (process.env.LIKE_ENABLED || 'true').toLowerCase() !== 'false';
const STATUS_JID = 'status@broadcast';

const logger = pino({ level: process.env.LOG_LEVEL || 'warn' });
const seen = new Set();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false,
    // Stay invisible: don't flip presence to "online" on connect and never
    // send read receipts for status messages (so we don't appear in the
    // uploader's viewer list).
    markOnlineOnConnect: false,
    syncFullHistory: false,
    shouldIgnoreJid: () => false,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (u) => {
    const { connection, lastDisconnect, qr } = u;
    if (qr) {
      console.log('\nScan this QR from WhatsApp → Linked Devices:\n');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') {
      const me = sock.user?.id?.split(':')[0] || 'unknown';
      console.log(`[connected] logged in as ${me}`);
      console.log(`[config] like=${LIKE_ENABLED} emoji=${LIKE_EMOJI} stealth=on`);
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = code === DisconnectReason.loggedOut;
      console.log(`[disconnected] code=${code} loggedOut=${loggedOut}`);
      if (!loggedOut) setTimeout(start, 2000);
      else console.log('Session logged out. Delete ./auth and re-pair.');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      if (msg.key?.remoteJid !== STATUS_JID) continue;
      if (msg.key?.fromMe) continue;
      if (!msg.key?.id || seen.has(msg.key.id)) continue;
      seen.add(msg.key.id);

      const author = msg.key.participant || msg.participant;
      if (!author) continue;

      // Intentionally do NOT call sock.readMessages([msg.key]) — that is
      // what sends the "viewed" receipt. By ignoring it we read the status
      // payload locally but stay invisible to the uploader.
      const mediaKind = Object.keys(msg.message || {})[0] || 'unknown';
      console.log(`[status] from=${author} type=${mediaKind} id=${msg.key.id}`);

      if (!LIKE_ENABLED) continue;
      try {
        if (REACT_DELAY_MS > 0) await sleep(REACT_DELAY_MS);
        await sock.sendMessage(
          STATUS_JID,
          { react: { text: LIKE_EMOJI, key: msg.key } },
          { statusJidList: [author] },
        );
        console.log(`[liked]  ${author} with ${LIKE_EMOJI}`);
      } catch (err) {
        console.error(`[like-failed] ${author}: ${err?.message || err}`);
      }
    }
  });
}

start().catch((e) => {
  console.error('fatal:', e);
  process.exit(1);
});
