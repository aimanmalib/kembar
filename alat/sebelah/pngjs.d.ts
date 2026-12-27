// The parts of pngjs (MIT) this kit uses; the package ships no types.
declare module 'pngjs' {
  export interface Picture {
    width: number;
    height: number;
    /** RGBA, 8 bits a channel, row by row. */
    data: Buffer;
  }
  export class PNG implements Picture {
    static sync: {
      read(file: Buffer): Picture;
      /** Colour type 2 leaves the alpha channel out. */
      write(picture: Picture, options?: { colorType: 2 | 6 }): Buffer;
    };
    static bitblt(from: Picture, to: Picture, fromX: number, fromY: number, width: number, height: number, toX: number, toY: number): void;
    constructor(size: { width: number; height: number });
    width: number;
    height: number;
    data: Buffer;
  }
}
