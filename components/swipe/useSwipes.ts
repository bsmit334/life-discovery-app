"use client";
// Keeps a stack going: the card moves on at once, and answers are sent one after another in the order they were given.
import { useCallback, useEffect, useRef, useState } from "react";
import type { SwipeCard } from "@/lib/swipeKinds";

export interface Reply { itemId?: string; /** The save is new, so undo may remove it. */ fresh?: boolean }
export interface Answer { card: SwipeCard; yes: boolean; reply?: Reply }

export function useSwipes<R extends Reply>({ start, before = [], send, undo, onReply, onError }: {
  start: SwipeCard[]; before?: Answer[];
  send: (card: SwipeCard, yes: boolean) => Promise<R | undefined>;
  undo: (a: Answer) => Promise<unknown>;
  onReply?: (a: Answer, reply: R) => void;
  onError: (message: string) => void;
}) {
  const [left, setLeft] = useState(start);
  const [answers, setAnswers] = useState<Answer[]>(before);
  const [sending, setSending] = useState(0);
  const line = useRef<Promise<unknown>>(Promise.resolve());
  // What the server said about each card, for undo: it may arrive after the next swipe.
  const replies = useRef(new Map<string, Reply>());
  const fns = useRef({ send, undo, onReply, onError });
  useEffect(() => { fns.current = { send, undo, onReply, onError }; });

  const queue = useCallback((job: () => Promise<void>) => {
    setSending((n) => n + 1);
    line.current = line.current.then(job).catch((e) => fns.current.onError((e as Error).message)).finally(() => setSending((n) => n - 1));
  }, []);

  const answer = useCallback((card: SwipeCard, yes: boolean) => {
    setLeft((xs) => xs.filter((x) => x.key !== card.key));
    setAnswers((xs) => [...xs.filter((x) => x.card.key !== card.key), { card, yes }]);
    queue(async () => {
      try {
        const r = await fns.current.send(card, yes);
        if (!r) return;
        replies.current.set(card.key, r);
        fns.current.onReply?.({ card, yes }, r);
      } catch (e) {
        // It didn't go through: put the card back rather than pretend.
        setAnswers((xs) => xs.filter((x) => x.card.key !== card.key));
        setLeft((xs) => (xs.some((x) => x.key === card.key) ? xs : [card, ...xs]));
        throw e;
      }
    });
  }, [queue]);

  const back = useCallback(() => {
    const last = answers.at(-1);
    if (!last) return null;
    setAnswers((xs) => xs.slice(0, -1));
    setLeft((xs) => [last.card, ...xs.filter((x) => x.key !== last.card.key)]);
    queue(async () => {
      await fns.current.undo({ ...last, reply: replies.current.get(last.card.key) });
      replies.current.delete(last.card.key);
    });
    return last.card;
  }, [answers, queue]);

  const reset = useCallback((l: SwipeCard[], a: Answer[]) => { setLeft(l); setAnswers(a); }, []);
  return { left, answers, answer, back, reset, settled: sending === 0 };
}
