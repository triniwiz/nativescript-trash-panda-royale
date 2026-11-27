/**
 * @colyseus/sdk's WebSocket transport tries Node's constructor first,
 * `new WebSocket(url, { headers, protocols })`, and falls back to the browser's,
 * `new WebSocket(url, protocols)`, when that throws. A browser throws on the object; the
 * Windows runtime's WebSocket doesn't: it takes the object as a subprotocol, "[object Object]",
 * refuses it as an invalid token, and closes (1006) without ever reaching the server. Here the
 * transport always makes the browser's WebSocket (looked up when it connects, so whatever the
 * platform layer installed is the one used). The app sends no custom headers on the socket.
 *
 * @returns {import('vite').Plugin}
 */
export function colyseusBrowserWebSocket() {
  const FILE = /[\\/]@colyseus[\\/]sdk[\\/]build[\\/]transport[\\/]WebSocketTransport\.mjs$/;
  const NODE_FIRST = 'this.ws = new WebSocket(url, { headers, protocols: this.protocols });';

  return {
    name: 'colyseus-browser-websocket',
    enforce: 'pre',
    transform(code, id) {
      if (!FILE.test(id.split('?')[0])) return null;
      if (!code.includes(NODE_FIRST)) {
        this.warn('@colyseus/sdk WebSocketTransport changed: the browser-WebSocket workaround no longer applies');
        return null;
      }
      return { code: code.replace(NODE_FIRST, 'this.ws = new globalThis.WebSocket(url, this.protocols);'), map: null };
    },
  };
}
