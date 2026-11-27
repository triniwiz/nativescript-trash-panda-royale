import type { EventData, View } from '@nativescript/core';
import type { Canvas } from '@nativescript/canvas';
import 'react';

// React's DOM typings already cover the HTML-shaped MasonKit elements (<div>,
// <section>, <span>, <button>, ...). These add what NativeScript brings on top.
// `onClick` is a NativeScript `tap`; any other `on<Event>` prop listens for the
// NativeScript event of that name (`onLoaded` → `loaded`).
declare module 'react' {
  interface HTMLAttributes<T> {
    /** The view joined the visual tree; `args.object` is the view. */
    onLoaded?: (args: EventData & { object: View }) => void;
    /** The view was laid out at a new size or place. */
    onLayoutChanged?: (args: EventData & { object: View }) => void;
    /** iOS: lay out under the status bar, notch and home indicator. */
    iosOverflowSafeArea?: boolean;
    /** Android: lay out under the system bars (`ignore`), or which edges to keep clear. */
    androidOverflowEdge?: string;
  }

  interface InputHTMLAttributes<T> {
    /** Return/Enter pressed in the field. */
    onReturnPress?: (args: EventData & { object: View }) => void;
  }

  interface CanvasHTMLAttributes<T> {
    iosOverflowSafeArea?: boolean;
    /** The canvas joined the visual tree; `args.object` is the canvas. */
    onLoaded?: (args: EventData & { object: Canvas }) => void;
  }

  interface SVGAttributes<T> {
    /** SVG markup (or a path to a file) for @nativescript/canvas-svg to draw. */
    src?: string;
  }

  namespace JSX {
    interface IntrinsicElements {
      /** MasonKit's scroll container. */
      scroll: DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}
