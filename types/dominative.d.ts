// dominative 0.1.4's package.json points "types" at an index.d.ts it doesn't ship. These are
// the parts the app imports (src/dom.ts, src/react-dom.ts).
declare module 'dominative' {
  export function makeView(base: any, options?: { childrenPolicy?: string; [key: string]: any }): any;
  export function registerElement(tag: string, element: any): void;
  export function aliasTagName(transform: (tag: string) => string): void;
  export const scope: Record<string, any>;
}
