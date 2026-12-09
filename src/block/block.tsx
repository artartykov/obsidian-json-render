import { MarkdownRenderChild, type App, type MarkdownPostProcessorContext } from 'obsidian';
import { relocateBlockSection } from '../state/block-section';
import {
  closeTabHandoffs,
  offerModeHandoff,
  isOffered,
  takeHandoff,
  type BlockLocation,
} from './handoff';
import { BlockSession } from './session';
import { shouldMountBlock } from './shown-mode';
import { blockView, watchMode } from './view-mode';

export class JsonRenderBlock extends MarkdownRenderChild {
  private session: BlockSession | null = null;
  private location: BlockLocation | null = null;
  private replaced = false;

  constructor(
    private readonly app: App,
    private readonly source: string,
    containerEl: HTMLElement,
    private readonly ctx: MarkdownPostProcessorContext,
  ) {
    super(containerEl);
  }

  onload(): void {
    if (this.containerEl.isConnected) this.observeMode();
    else this.register(this.containerEl.onNodeInserted(() => this.observeMode(), true));
  }

  onunload(): void {
    this.release(this.location !== null && !this.isShown());
    const view = this.location?.view;
    if (view) closeTabHandoffs(view);
    this.location = null;
  }

  private observeMode(): void {
    const view = blockView(this.app, this.containerEl);
    this.location = {
      container: this.containerEl,
      ctx: this.ctx,
      renderedSource: this.source,
      view,
    };
    if (view)
      this.register(
        watchMode(view.tab, {
          hide: () => {
            if (!this.isShown()) this.release(true);
          },
          show: () => this.activate(),
        }),
      );
    else this.activate();
  }

  private isShown(): boolean {
    const view = this.location?.view;
    return shouldMountBlock(view?.mode ?? null, view?.tab.getMode() ?? null);
  }

  private activate(): void {
    const location = this.location;
    if (
      !location ||
      this.session ||
      this.replaced ||
      !location.container.isConnected ||
      !this.isShown()
    )
      return;
    const releaseOwner = () => {
      this.replaced = true;
      this.session = null;
    };
    const offered = takeHandoff(location);
    if (offered) {
      this.session = offered;
      offered.move(location, releaseOwner);
    } else if (this.hasCurrentSource(location)) {
      this.session = new BlockSession(this.app, location, releaseOwner);
      this.session.load();
    }
  }

  private hasCurrentSource(location: BlockLocation): boolean {
    const { view, ctx, container, renderedSource } = location;
    if (!view || view.embedded) return true;
    const section = ctx.getSectionInfo(container);
    if (!section) return true;
    const text = view.tab.getViewData();
    return section.text === text || relocateBlockSection(section, renderedSource, text) !== null;
  }

  private release(modeChanged: boolean): void {
    const session = this.session;
    this.session = null;
    if (!session) return;
    if (modeChanged) offerModeHandoff(session);
    if (isOffered(session)) session.park();
    else session.end();
  }
}
