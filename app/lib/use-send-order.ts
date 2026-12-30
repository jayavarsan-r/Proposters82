import { useCallback, useEffect, useRef, useState } from 'react';
import type { CheckoutResult, OrderRequest, ReadyPhoto } from '~/orders/order';
import { currentAttempt, useAttempt } from './checkout';
import type { ReadyFile } from './ready-photos';
import { uploadFile } from './upload-file';

export interface Sending {
  photo: string;
  state: 'waiting' | 'going' | 'sent' | 'failed';
  /** From 0 to 1. */
  part: number;
}
export type Step = 'idle' | 'checking' | 'preparing' | 'sending' | 'saving';
type Finished = Exclude<CheckoutResult, { status: 'upload' | 'photosMissing' | 'usedUp' }>;
export type SendResult = { checkout: string; result: Finished | { status: 'failed' } };

export interface NewOrder {
  request: OrderRequest;
  /** Makes the photos ready to send. Not called when they come later, or when nothing is sent. */
  photos: () => Promise<ReadyFile[]>;
  robotToken: () => Promise<string>;
}

const AT_A_TIME = 3;
const NO_ROBOT_CHECK = {
  status: 'refused',
  message: 'The robot check did not load. Check your connection, turn off any blocker, and try again.',
} as const;

async function post(path: string, body: object): Promise<CheckoutResult> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok && response.status !== 429) throw new Error(String(response.status));
  return (await response.json()) as CheckoutResult;
}

/**
 * Sends an order: checks it, sends its photos, saves it. The photos wait for a retry when one fails, and
 * everything can be started again without a second order or sending a photo twice.
 */
export function useSendOrder() {
  const [step, setStep] = useState<Step>('idle');
  const [sending, setSending] = useState<Sending[]>([]);
  const stop = useRef<AbortController | null>(null);
  /** Photos that arrived, by their id and size. */
  const arrived = useRef(new Set<string>());
  const retries = useRef(new Map<string, () => void>());

  const change = useCallback(
    (photo: string, next: Partial<Sending>) =>
      setSending((all) => all.map((one) => (one.photo === photo ? { ...one, ...next } : one))),
    [],
  );

  /** Resolves when all photos arrived. One that fails waits until the customer tries it again. */
  const sendPhotos = useCallback(
    (files: readonly { url: string; ready: ReadyFile }[], signal: AbortSignal) =>
      new Promise<'sent' | 'gone' | 'stopped'>((resolve) => {
        const queue = [...files];
        let left = files.length;
        let going = 0;
        signal.addEventListener('abort', () => resolve('stopped'), { once: true });
        const next = () => {
          while (going < AT_A_TIME && queue.length > 0) void run(queue.shift()!);
        };
        const run = async (file: (typeof files)[number]) => {
          const { photo } = file.ready;
          going += 1;
          change(photo, { state: 'going', part: 0 });
          const result = await uploadFile(file.url, file.ready.file, (part) => change(photo, { part }), signal);
          going -= 1;
          if (result === 'stopped') return;
          if (result === 'sent') {
            arrived.current.add(nameOf(file.ready));
            change(photo, { state: 'sent', part: 1 });
            left -= 1;
            if (left === 0) resolve('sent');
          } else {
            change(photo, { state: 'failed', part: 0 });
            // An old address stays old: the whole order asks for new ones
            retries.current.set(photo, result === 'gone' ? () => resolve('gone') : () => {
              change(photo, { state: 'waiting' });
              queue.push(file);
              next();
            });
          }
          next();
        };
        next();
      }),
    [change],
  );

  const send = useCallback(
    async ({ request, photos, robotToken }: NewOrder): Promise<SendResult | null> => {
      const control = new AbortController();
      stop.current = control;
      const { signal } = control;
      const end = (checkout: string, result: SendResult['result']) => {
        if (signal.aborted) return null;
        setStep('idle');
        setSending([]);
        return { checkout, result };
      };
      let { checkout, replaces } = currentAttempt();
      try {
        setStep('preparing');
        const files = await photos();
        // A new address, a lost photo or a used up attempt starts here again
        for (let rounds = 0; rounds < 6 && !signal.aborted; rounds += 1) {
          setStep('checking');
          let token: string;
          try {
            token = await robotToken();
          } catch {
            return end(checkout, NO_ROBOT_CHECK);
          }
          const about: ReadyPhoto[] = files.map(({ photo, bytes, width, height }) => ({ photo, bytes, width, height }));
          let answer = await post('/api/orders', { ...request, checkout, replaces, photos: about, robotToken: token });
          if (answer.status === 'usedUp') {
            replaces = checkout;
            useAttempt.setState({ checkout: null });
            // The photos went to the old attempt
            arrived.current.clear();
            checkout = currentAttempt().checkout;
            continue;
          }
          if (answer.status === 'upload') {
            const uploads = answer.uploads.map(({ photo, url }) => ({ url, ready: files.find((file) => file.photo === photo)! }));
            setSending(uploads.map(({ ready }) => ({ photo: ready.photo, state: arrived.current.has(nameOf(ready)) ? 'sent' : 'waiting', part: 0 })));
            setStep('sending');
            const waiting = uploads.filter(({ ready }) => !arrived.current.has(nameOf(ready)));
            if (waiting.length > 0) {
              const sent = await sendPhotos(waiting, signal);
              if (sent === 'stopped') return null;
              if (sent === 'gone') continue;
            }
            setStep('saving');
            answer = await post('/api/orders/finish', { checkout });
          }
          if (answer.status === 'photosMissing') {
            for (const photo of answer.photos) {
              const file = files.find((one) => one.photo === photo);
              if (file) arrived.current.delete(nameOf(file));
            }
            continue;
          }
          if (answer.status !== 'upload' && answer.status !== 'usedUp') return end(checkout, answer);
        }
        return end(checkout, { status: 'failed' });
      } catch {
        return end(checkout, { status: 'failed' });
      }
    },
    [sendPhotos],
  );

  const cancel = useCallback(() => {
    stop.current?.abort();
    setStep('idle');
    setSending([]);
  }, []);
  const retry = useCallback((photo: string) => {
    const again = retries.current.get(photo);
    retries.current.delete(photo);
    again?.();
  }, []);
  // Leaving the page stops the sending, so an order is never saved behind someone's back
  useEffect(() => () => stop.current?.abort(), []);

  return { step, sending, send, retry, cancel };
}

const nameOf = ({ photo, bytes }: ReadyPhoto) => `${photo} ${bytes}`;
