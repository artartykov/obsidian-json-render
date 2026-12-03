import { Plugin } from 'obsidian';
import { JsonRenderBlock } from './block/block';
import { preloadCompiler } from './catalog/styles/runtime';

export default class JsonRenderPlugin extends Plugin {
  onload(): void {
    this.registerMarkdownCodeBlockProcessor('json-render', (source, el, ctx) => {
      ctx.addChild(new JsonRenderBlock(this.app, source, el, ctx));
    });
    this.app.workspace.onLayoutReady(preloadCompiler);
  }
}
