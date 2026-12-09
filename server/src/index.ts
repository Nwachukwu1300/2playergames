// The online game server: makes rooms, serves invite links, and runs each match through the app's own referee.
import { randomBytes } from 'node:crypto';
import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';
import { ServerOptions, WebSocket, WebSocketServer } from 'ws';
import { PlayableId, playableIds } from '../../app/src/engine/registry';
import { ONLINE_CODE_LENGTH, SCHEME } from '../../app/src/net/code';
import { Hub } from '../../app/src/net/hub';
import { MAX_MESSAGE } from '../../app/src/net/protocol';

const PING_MS = 30_000;
const SWEEP_MS = 60_000;
const INVITE = new RegExp(`^/j/([A-Z0-9]{${ONLINE_CODE_LENGTH}})$`);

// shortcut: with TRUST_PROXY set (render.yaml), trusts the last X-Forwarded-For entry, the one Render's proxy adds
// (a phone can only fake earlier ones). Without it anyone could send the header, so only the socket counts.
// If logs show every player with the same address, Render put another proxy in front: switch to its client IP header.
function addressOf(req: IncomingMessage): string {
  const forwarded = process.env.TRUST_PROXY ? req.headers['x-forwarded-for']?.toString().split(',').pop()?.trim() : undefined;
  const ip = forwarded || req.socket.remoteAddress || '';
  return isIP(ip) ? ip : 'unknown';
}

// The hosted web app (render.yaml). Browsers on any other site may not make rooms or open sockets here.
const webApp = () => process.env.WEB_APP_URL;

// The phone apps send no Origin (fetch) or this server's own address (WebSocket); browsers send their page's.
// shortcut: only stops other websites; any program outside a browser can send whatever Origin it likes.
function originOk(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin || origin === webApp()) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false; // "null" from sandboxed pages and files
  }
}

function send(req: IncomingMessage, res: ServerResponse, status: number, body: string, type = 'application/json') {
  const cors = req.headers.origin && req.headers.origin === webApp() ? { 'access-control-allow-origin': req.headers.origin } : {};
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', vary: 'origin', ...cors }).end(body);
}

function readBody(req: IncomingMessage, limit = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > limit) {
        reject(new Error('too-big'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

const invitePage = (code: string, web = webApp()) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Join my match</title></head><body style="font-family:system-ui;text-align:center;padding:48px 20px">
<h1>You're invited to a match!</h1><p>Room code</p><p style="font-size:44px;letter-spacing:8px;font-weight:700">${code}</p>
<p><a href="${SCHEME}://online/${code}" style="font-size:22px">Open in Tussle</a></p>
${web ? `<p><a href="${web}/j/${code}" style="font-size:22px">Play in your browser</a></p>` : ''}
<p>Or open the app, pick the game, choose Online, then Join and type the code.</p></body></html>`;

/** Starts listening; resolves once it is, with the port and a way to stop. */
export function start(port: number): Promise<{ port: number; stop: () => Promise<void> }> {
  const hub = new Hub((n) => new Uint8Array(randomBytes(n)));

  const server = createServer(async (req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (req.method === 'GET' && path === '/health') return send(req, res, 200, '{"ok":true}');

    const invite = req.method === 'GET' && path.match(INVITE);
    if (invite) return send(req, res, 200, invitePage(invite[1]), 'text/html; charset=utf-8');

    if (req.method === 'POST' && path === '/rooms') {
      if (!originOk(req)) return send(req, res, 403, '{"error":"bad-origin"}');
      let game: unknown;
      try {
        game = JSON.parse(await readBody(req)).game;
      } catch {
        return send(req, res, 400, '{"error":"bad-request"}');
      }
      if (!playableIds.includes(game as PlayableId)) return send(req, res, 400, '{"error":"bad-game"}');
      const room = hub.create(game as PlayableId, addressOf(req));
      return room ? send(req, res, 200, JSON.stringify(room)) : send(req, res, 429, '{"error":"busy"}');
    }
    send(req, res, 404, '{"error":"not-found"}');
  });

  // closeTimeout: Render's proxy holds a closed socket open for ~10 s, which would keep a player who quit looking "here".
  // ws 8.23 has it; @types/ws (8.18) doesn't list it yet.
  const options: ServerOptions & { closeTimeout: number } = { server, maxPayload: MAX_MESSAGE, closeTimeout: 1000, verifyClient: ({ req }: { req: IncomingMessage }) => originOk(req) };
  const wss = new WebSocketServer(options);
  const alive = new WeakMap<WebSocket, boolean>();
  wss.on('connection', (ws, req) => {
    alive.set(ws, true);
    ws.on('pong', () => alive.set(ws, true));
    const side = hub.connect({ send: (t) => ws.readyState === WebSocket.OPEN && ws.send(t), close: () => ws.close() }, addressOf(req));
    ws.on('message', (data) => side.receive(data.toString()));
    ws.on('close', side.closed);
    ws.on('error', () => ws.terminate());
  });

  // Pings keep Render from closing quiet sockets, and drop phones that vanished without saying goodbye.
  const timers = [
    setInterval(() => {
      for (const ws of wss.clients) {
        if (!alive.get(ws)) ws.terminate();
        else {
          alive.set(ws, false);
          ws.ping();
        }
      }
    }, PING_MS),
    setInterval(() => hub.sweep(), SWEEP_MS),
  ];

  return new Promise((resolve) => {
    server.listen(port, () => {
      const address = server.address();
      resolve({
        port: typeof address === 'object' && address ? address.port : port,
        stop: () =>
          new Promise((done) => {
            timers.forEach(clearInterval);
            wss.clients.forEach((ws) => ws.terminate());
            wss.close();
            server.close(() => done());
            server.closeAllConnections(); // idle keep-alive connections would hold close() open
          }),
      });
    });
  });
}
