import { Plugin } from 'obsidian';
import { JsonRenderBlock } from './block/block';

export default class JsonRenderPlugin extends Plugin {
  onload(): void {
    this.registerEvent(this.app.workspace.on('layout-change', JsonRenderBlock.reconcile));
    this.registerEvent(this.app.workspace.on('file-open', JsonRenderBlock.reconcile));
    this.registerMarkdownCodeBlockProcessor('json-render', (source, el, ctx) => {
      ctx.addChild(new JsonRenderBlock(this.app, source, el, ctx));
    });
  }
}
