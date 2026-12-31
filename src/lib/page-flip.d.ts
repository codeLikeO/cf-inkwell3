declare module 'page-flip' {
  export type FlipCorner = 'top' | 'bottom';

  export interface PageFlipUI {
    getDistElement(): HTMLElement;
    getMousePos(x: number, y: number): { x: number; y: number };
    [key: string]: any;
  }

  export class PageFlip {
    constructor(host: HTMLElement, options: any);
    loadFromHTML(elements: NodeListOf<HTMLElement> | HTMLElement[]): void;
    on(event: string, callback: (e: any) => void): void;
    flip(page: number, corner?: FlipCorner): void;
    flipNext(corner?: FlipCorner): void;
    flipPrev(corner?: FlipCorner): void;
    turnToPage(page: number): void;
    getState(): string;
    getUI(): PageFlipUI;
    getCurrentPageIndex(): number;
    getPageCount(): number;
    update(): void;
    destroy(): void;
  }
}
