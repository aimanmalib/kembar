// The one part of pngjs (MIT) this kit uses; the package ships no types.
declare module 'pngjs' {
  export interface Picture {
    width: number;
    height: number;
    /** RGBA, 8 bits a channel, row by row. */
    data: Buffer;
  }
  export const PNG: { sync: { read(file: Buffer): Picture; write(picture: Picture): Buffer } };
}
