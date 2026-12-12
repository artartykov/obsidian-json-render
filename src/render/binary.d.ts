declare module '*.woff' {
  const data: Uint8Array;
  export default data;
}

declare module '*.wasm' {
  const data: Uint8Array<ArrayBuffer>;
  export default data;
}

declare module 'virtual:emoji' {
  const svgs: Record<string, string>;
  export default svgs;
}
