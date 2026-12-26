/** Shared by the WebGL scissor pass and the DOM button laid over it. */
export const insetBox = (w: number, h: number) => { const iw = Math.round(Math.min(230, Math.max(116, w * .27))); return { w: iw, h: Math.min(Math.round(iw * .95), Math.round(h * .42)), m: 12 }; };
