import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';

interface Turnstile {
  render: (box: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const LONGEST_WAIT = 60_000;

let loading: Promise<Turnstile> | null = null;
function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('No robot check')));
    script.onerror = () => reject(new Error('No robot check'));
    document.head.append(script);
  }).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

export interface RobotCheckHandle {
  /** A token for one request. Waits until there is one. */
  take: () => Promise<string>;
}

/** Cloudflare Turnstile. It stays out of sight, unless it wants the customer to tick a box. */
export function RobotCheck({ siteKey, ref }: { siteKey: string; ref: Ref<RobotCheckHandle> }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const token = useRef<string | null>(null);
  const waiting = useRef<{ resolve: (token: string) => void; reject: (error: Error) => void } | null>(null);
  const start = useRef<() => void>(() => {});

  useEffect(() => {
    let gone = false;
    const fail = () => {
      waiting.current?.reject(new Error('No robot check'));
      waiting.current = null;
    };
    start.current = () => {
      loadTurnstile().then((turnstile) => {
        if (gone || widget.current !== null || !box.current) return;
        widget.current = turnstile.render(box.current, {
          sitekey: siteKey,
          appearance: 'interaction-only',
          callback: (next: string) => {
            if (waiting.current) waiting.current.resolve(next);
            else token.current = next;
            waiting.current = null;
          },
          'expired-callback': () => { token.current = null; },
          'error-callback': fail,
        });
      }, fail);
    };
    start.current();
    return () => {
      gone = true;
      if (widget.current !== null) window.turnstile?.remove(widget.current);
      widget.current = null;
      token.current = null;
    };
  }, [siteKey]);

  useImperativeHandle(ref, () => ({
    async take() {
      // The script may have failed on a bad connection a minute ago
      if (widget.current === null) start.current();
      const next =
        token.current ??
        (await new Promise<string>((resolve, reject) => {
          waiting.current = { resolve, reject };
          setTimeout(() => reject(new Error('No robot check')), LONGEST_WAIT);
        }));
      token.current = null;
      // A token works once, so the next one is on its way
      if (widget.current !== null) window.turnstile?.reset(widget.current);
      return next;
    },
  }), []);

  return <div ref={box} />;
}
