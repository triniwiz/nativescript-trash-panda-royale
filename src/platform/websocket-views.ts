/**
 * Typed-array views go to WebSocket.send as exact copies of their bytes. Colyseus sends
 * subarrays; @valor/nativescript-websockets (iOS, Android) sent a view's whole underlying buffer
 * (on Android it overran its byte[]: "offset=1 length=1 dst.length=1"), and a send of the wrong
 * bytes makes the server drop the connection. Patched on the prototype, so a WebSocket class
 * captured before this runs (the SDK takes it when its module loads) gets it too.
 */
export function exactViewSends() {
  const proto = (globalThis as any).WebSocket?.prototype;
  if (!proto || proto.__exactViews) return;
  const send = proto.send;
  proto.send = function (this: unknown, data: unknown) {
    if (ArrayBuffer.isView(data) && (data.byteOffset !== 0 || data.byteLength !== data.buffer.byteLength)) {
      data = new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice().buffer;
    }
    return send.call(this, data);
  };
  proto.__exactViews = true;
}
