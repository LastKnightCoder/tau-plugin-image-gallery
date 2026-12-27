import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { MediaImage, useI18n } from "@tau/plugins";
import { GalleryMode, type GallerySetting, type ImageGalleryItem } from "../types";
import { appearanceStyle } from "../appearance";
import { messages } from "../i18n";
import { calculateLayout, DEFAULT_CONFIG, toImageDimension } from "./layoutCalculator";
import { calculateMasonryLayout, DEFAULT_MASONRY_CONFIG } from "./masonryCalculator";

interface GridGalleryProps extends Pick<
  GallerySetting,
  "mode" | "height" | "margins" | "lastRow" | "columnCount" | "borderRadius" | "shadow"
> {
  items: ImageGalleryItem[];
  onUpdateDimensions?: (items: ImageGalleryItem[]) => void;
  onItemClick: (index: number) => void;
  onItemDoubleClick: (index: number) => void;
}

type ImageSize = { url: string; width: number; height: number };

function useImageDimensions(
  items: ImageGalleryItem[],
  onUpdateDimensions: GridGalleryProps["onUpdateDimensions"],
) {
  const [measured, setMeasured] = useState(new Map<string, ImageSize>());
  const pending = useRef(new Map<string, ImageSize>());
  const frame = useRef<number | null>(null);
  const latest = useRef({ items, onUpdateDimensions });

  useLayoutEffect(() => {
    latest.current = { items, onUpdateDimensions };
  });
  useLayoutEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      pending.current.clear();
    },
    [],
  );

  const measure = (item: ImageGalleryItem, image: HTMLImageElement) => {
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height || (width === item.width && height === item.height)) return;
    pending.current.set(item.id, { url: item.url, width, height });
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      // 图册按整组写回，加载期间可能已排序、删除或更换图片。
      const { items, onUpdateDimensions } = latest.current;
      const sizes = pending.current;
      pending.current = new Map();
      if (!onUpdateDimensions) {
        setMeasured((previous) => new Map([...previous, ...sizes]));
        return;
      }
      let changed = false;
      const next = items.map((current) => {
        const size = sizes.get(current.id);
        if (
          !size ||
          size.url !== current.url ||
          (size.width === current.width && size.height === current.height)
        )
          return current;
        changed = true;
        return { ...current, width: size.width, height: size.height };
      });
      if (changed) onUpdateDimensions(next);
    });
  };

  const dimensions = useMemo(
    () =>
      items.map((item) => {
        const size = measured.get(item.id);
        return toImageDimension(size?.url === item.url ? { ...item, ...size } : item);
      }),
    [items, measured],
  );

  return { dimensions, measure };
}

export default function GridGallery({
  items,
  mode,
  height = DEFAULT_CONFIG.rowHeight,
  margins = DEFAULT_CONFIG.margins,
  lastRow = DEFAULT_CONFIG.lastRow,
  columnCount = DEFAULT_MASONRY_CONFIG.columnCount,
  borderRadius,
  shadow,
  onUpdateDimensions,
  onItemClick,
  onItemDoubleClick,
}: GridGalleryProps) {
  const { t } = useI18n(messages);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const { dimensions, measure } = useImageDimensions(items, onUpdateDimensions);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setContainerWidth(entry.contentRect.width);
    });
    setContainerWidth(container.offsetWidth);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const layout = useMemo(
    () =>
      mode === GalleryMode.Vertical
        ? calculateMasonryLayout(dimensions, containerWidth, {
            columnCount,
            gap: margins,
          })
        : calculateLayout(dimensions, containerWidth, {
            rowHeight: height,
            margins,
            lastRow,
          }),
    [mode, dimensions, containerWidth, columnCount, margins, height, lastRow],
  );
  const appearance = appearanceStyle(borderRadius, shadow);

  return (
    <div
      ref={containerRef}
      className="ig:relative ig:w-full"
      style={{ height: layout.totalHeight || "auto" }}
    >
      {containerWidth > 0 ? (
        dimensions.map((item, index) => {
          // 两种布局均保留原序。隐藏末行时仍需测量，真实比例可能使它变成完整行。
          const box = layout.items[index];
          return (
            <div
              key={item.id}
              hidden={!box}
              className="ig:absolute ig:cursor-pointer ig:overflow-hidden"
              style={
                box && {
                  width: box.width,
                  height: box.height,
                  top: box.top,
                  left: box.left,
                  ...appearance,
                }
              }
              onClick={() => onItemClick(index)}
              onDoubleClick={() => onItemDoubleClick(index)}
            >
              <MediaImage
                key={item.url}
                url={item.url}
                alt={item.desc || ""}
                loading={box ? "lazy" : "eager"}
                onLoad={(event) => measure(item, event.currentTarget)}
                className="ig:h-full ig:w-full ig:object-cover"
              />
            </div>
          );
        })
      ) : (
        <div
          className="ig:h-48 ig:animate-pulse ig:rounded-[var(--tau-radius-sm)] ig:bg-[var(--ed-bg-hover)]"
          aria-label={t("images.loading.aria")}
        />
      )}
    </div>
  );
}
