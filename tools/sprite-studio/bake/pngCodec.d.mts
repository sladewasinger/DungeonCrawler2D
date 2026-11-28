export function decodePng(buf: Uint8Array): { readonly width: number; readonly height: number; readonly rgba: Uint8Array };
export function encodePng(width: number, height: number, rgba: Uint8Array): Uint8Array;
