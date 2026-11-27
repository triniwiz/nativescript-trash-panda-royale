// iOS and Android have no WebSocket of their own: the Colyseus SDK connects with this one.
import '@valor/nativescript-websockets';
import { exactViewSends } from './websocket-views';

exactViewSends();
