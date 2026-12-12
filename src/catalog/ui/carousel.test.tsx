import { EventEmitter } from 'node:events';
import { Window } from 'happy-dom';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test, vi } from 'vitest';
import { Carousel, CarouselNext, CarouselPrevious } from './carousel';

function createApi() {
  return Object.assign(new EventEmitter(), {
    canScrollPrev: vi.fn(() => false),
    canScrollNext: vi.fn(() => true),
  });
}

let api: ReturnType<typeof createApi>;
vi.mock('embla-carousel-react', () => ({ default: () => [null, api] }));

afterEach(() => {
  vi.unstubAllGlobals();
});

test.each(['select', 'reInit'])('Carousel handles %s once only while subscribed', (event) => {
  const window = new Window();
  vi.stubGlobal('window', window);
  vi.stubGlobal('document', window.document);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.body);
  const render = (current: typeof api) => {
    api = current;
    act(() => {
      root.render(
        <Carousel>
          <CarouselPrevious />
          <CarouselNext />
        </Carousel>,
      );
    });
  };
  const disabled = () =>
    Array.from(document.querySelectorAll('button'), (button) => button.disabled);
  const first = createApi();
  const unrelated = vi.fn();
  first.on(event, unrelated);
  const emit = () => {
    act(() => {
      first.emit(event, first);
    });
  };
  const expectSyncs = (count: number) => {
    expect(first.canScrollPrev).toHaveBeenCalledTimes(count);
    expect(first.canScrollNext).toHaveBeenCalledTimes(count);
  };

  render(first);
  expectSyncs(1);
  expect(disabled()).toEqual([true, false]);
  first.canScrollPrev.mockReturnValue(true);
  first.canScrollNext.mockReturnValue(false);
  emit();
  expectSyncs(2);
  expect(disabled()).toEqual([false, true]);

  render(createApi());
  emit();
  expectSyncs(2);
  expect(disabled()).toEqual([true, false]);

  render(first);
  expectSyncs(3);
  emit();
  expectSyncs(4);
  act(() => root.unmount());
  emit();
  expectSyncs(4);
  expect(unrelated).toHaveBeenCalledTimes(4);
});
