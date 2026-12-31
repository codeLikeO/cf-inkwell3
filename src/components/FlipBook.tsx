import React, { useEffect, useRef, forwardRef, useImperativeHandle } from "react";
import { FlipCorner, PageFlip } from "page-flip";

interface FlipBookProps {
  children: React.ReactNode;
  width: number;
  height: number;
  scale: number;
  initialPage?: number;
  isMobile: boolean;
  renderKey: string;
  onFlip: (page: number) => void;
  onStateChange: (state: string) => void;
}

export interface FlipBookHandle {
  flipNext: (corner?: FlipCorner) => void;
  flipPrev: (corner?: FlipCorner) => void;
  flipToPage: (page: number, corner?: FlipCorner) => void;
  turnToPage: (page: number) => void;
}

export const FlipBook = forwardRef<FlipBookHandle, FlipBookProps>(
  ({ children, width, height, scale, initialPage = 0, isMobile, renderKey, onFlip, onStateChange }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const sourceRef = useRef<HTMLDivElement>(null);
    const flipBookRef = useRef<PageFlip | null>(null);
    const lastPageRef = useRef<number | null>(null);
    const scaleRef = useRef<number>(scale);
    scaleRef.current = scale;
    const initialPageRef = useRef(initialPage);
    initialPageRef.current = initialPage;

    const pagesCount = React.Children.count(children);

    useImperativeHandle(ref, () => ({
      flipNext: (corner: FlipCorner = "bottom") => {
        if (flipBookRef.current?.getState() === "read") {
          flipBookRef.current.flipNext(corner);
        }
      },
      flipPrev: (corner: FlipCorner = "bottom") => {
        if (flipBookRef.current?.getState() === "read") {
          flipBookRef.current.flipPrev(corner);
        }
      },
      flipToPage: (page: number, corner: FlipCorner = "bottom") => {
        if (!flipBookRef.current) return;
        const clamped = Math.max(0, Math.min(page, pagesCount - 1));
        if (flipBookRef.current.getState() === "read") {
          flipBookRef.current.flip(clamped, corner);
        } else {
          flipBookRef.current.turnToPage(clamped);
        }
      },
      turnToPage: (page: number) => {
        const clamped = Math.max(0, Math.min(page, pagesCount - 1));
        lastPageRef.current = clamped;
        if (flipBookRef.current) {
          flipBookRef.current.turnToPage(clamped);
        }
      },
    }));

    useEffect(() => {
      if (!containerRef.current || !sourceRef.current || pagesCount === 0) return;

      const container = containerRef.current;
      const host = document.createElement("div");
      host.style.width = `${width}px`;
      host.style.height = `${height}px`;
      container.appendChild(host);

      const engine = new PageFlip(host, {
        width: 580,
        height: 840,
        size: "fixed",
        minWidth: 580,
        maxWidth: 580,
        minHeight: 840,
        maxHeight: 840,
        usePortrait: true,
        autoSize: false,
        // 真实纸张手工翻页参数：适度阻尼时长 + 动态卷页折痕阴影 + 悬停翘角 + 完整拖拽交互
        flippingTime: 1050,
        drawShadow: true,
        maxShadowOpacity: 0.3,
        showCover: false,
        showPageCorners: true,
        useMouseEvents: true,
        swipeDistance: isMobile ? 20 : 28,
        clickEventForward: true,
        mobileScrollSupport: false,
      });

      engine.on("flip", (e: any) => {
        lastPageRef.current = e.data;
        onFlip(e.data);
      });
      engine.on("changeState", (e: any) => onStateChange(e.data));

      // 引擎会重写页节点的 cssText，让它只控制外壳，保留内层纸面的排版与主题。
      const pages = Array.from(sourceRef.current.children).map((node) => {
        const shell = document.createElement("div");
        shell.appendChild(node.cloneNode(true));
        return shell;
      });
      const targetPage = Math.min(lastPageRef.current ?? initialPageRef.current, Math.max(0, pagesCount - 1));
      engine.loadFromHTML(pages);

      // 关键修正：外层容器使用了 CSS transform: scale(scale) 适配屏幕，
      // 必须将 PageFlip UI 内部的鼠标/触控坐标按 1/scale 还原到书本真实像素坐标系，
      // 否则缩屏时拖拽页角、悬停翘角会偏离手指/光标位置。
      const ui = engine.getUI?.();
      if (ui && typeof ui.getMousePos === "function") {
        ui.getMousePos = function patchedGetMousePos(x: number, y: number) {
          const rect = this.getDistElement().getBoundingClientRect();
          const currentScale = scaleRef.current || 1;
          return {
            x: (x - rect.left) / currentScale,
            y: (y - rect.top) / currentScale,
          };
        };
      }

      engine.turnToPage(targetPage);
      onFlip(engine.getCurrentPageIndex());
      onStateChange(engine.getState());

      flipBookRef.current = engine;

      return () => {
        if (flipBookRef.current) {
          flipBookRef.current.destroy();
          flipBookRef.current = null;
        }
        if (container.contains(host)) {
          container.removeChild(host);
        }
      };
    }, [pagesCount, width, height, isMobile, renderKey, children, onFlip, onStateChange]);

    return (
      <div className="flip-book-container relative cursor-grab active:cursor-grabbing">
        <div ref={sourceRef} className="hidden" aria-hidden="true">
          {children}
        </div>
        <div ref={containerRef} className="flip-host" />
      </div>
    );
  }
);
