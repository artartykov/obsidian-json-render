import { Window } from 'happy-dom';
import { onTestFinished } from 'vitest';

export function markupItems(markup: string, selector: string) {
  const window = new Window();
  onTestFinished(() => window.happyDOM.close());
  const body = new window.DOMParser().parseFromString(markup, 'text/html').body;
  return Array.from(body.querySelectorAll(selector));
}

export function hasBackground(item: { getAttribute(name: string): string | null }) {
  return item
    .getAttribute('tw')
    ?.split(/\s+/)
    .some((token) => token.startsWith('bg-') && token !== 'bg-transparent');
}
