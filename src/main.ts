import { Plugin } from 'obsidian';
import { JsonRenderBlock } from './block/block';

export default class JsonRenderPlugin extends Plugin {
  onload(): void {
    this.registerMarkdownCodeBlockProcessor('json-render', (source, el, ctx) => {
      ctx.addChild(new JsonRenderBlock(this.app, source, el, ctx));
    });
  }
}
