import { createStateStore } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import {
  MarkdownRenderChild,
  setIcon,
  type App,
  type MarkdownPostProcessorContext,
} from 'obsidian';
import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { registry } from './registry';
import { PortalContainerContext } from './shadcn/portal';
import { mountShadow } from './shadow';
import { parseSpec } from './spec';
import { StateWriter } from './state-writer';

export class JsonRenderBlock extends MarkdownRenderChild {
  private root: Root | null = null;
  private detachPortals: (() => void) | null = null;

  constructor(
    private readonly app: App,
    private readonly source: string,
    containerEl: HTMLElement,
    private readonly ctx: MarkdownPostProcessorContext,
  ) {
    super(containerEl);
  }

  onload(): void {
    const result = parseSpec(this.source);
    if (!result.ok) {
      this.renderErrors(result.errors);
      return;
    }

    const store = createStateStore(result.spec.state ?? {});
    this.addChild(new StateWriter(this.app, this.ctx, this.containerEl, this.source, store));
    const { content, portals, detach } = mountShadow(this.containerEl);
    this.detachPortals = detach;
    this.root = createRoot(content);
    this.root.render(
      <StrictMode>
        <PortalContainerContext.Provider value={portals}>
          <JSONUIProvider registry={registry} store={store}>
            <Renderer spec={result.spec} registry={registry} />
          </JSONUIProvider>
        </PortalContainerContext.Provider>
      </StrictMode>,
    );
  }

  private renderErrors(errors: string[]): void {
    const callout = this.containerEl.createDiv({
      cls: 'callout json-render-error',
      attr: { 'data-callout': 'error' },
    });
    const title = callout.createDiv({ cls: 'callout-title' });
    setIcon(title.createDiv({ cls: 'callout-icon' }), 'zap');
    title.createDiv({ cls: 'callout-title-inner', text: 'Invalid json-render block' });
    const content = callout.createDiv({ cls: 'callout-content' });
    for (const error of errors) content.createDiv({ cls: 'json-render-error-detail', text: error });
  }

  onunload(): void {
    this.root?.unmount();
    this.root = null;
    this.detachPortals?.();
    this.detachPortals = null;
  }
}
