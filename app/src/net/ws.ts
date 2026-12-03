// Online connections: a WebSocket to the game server. The built-in WebSocket works in React Native, browsers and Node.
import type { Dial } from './client';

export function dialWs(url: string): Dial {
  return ({ onOpen, onMessage, onClose }) => {
    const ws = new WebSocket(url);
    let ended = false;
    // A failed socket fires both error and close; the Client must hear about it once.
    const end = () => {
      if (ended) return;
      ended = true;
      onClose();
    };
    ws.onopen = onOpen;
    ws.onmessage = (e) => typeof e.data === 'string' && onMessage(e.data);
    ws.onerror = end;
    ws.onclose = end;
    return {
      send: (t) => ws.readyState === WebSocket.OPEN && ws.send(t),
      close: () => {
        ws.close();
        end();
      },
    };
  };
}
