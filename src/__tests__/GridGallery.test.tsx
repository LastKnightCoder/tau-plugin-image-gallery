import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MediaImageProps } from "@tau/plugins";
import GridGallery from "../components/GridGallery";
import { GalleryMode, type ImageGalleryItem } from "../types";

// 白板的资源引用需要经宿主解析，浏览器不能直接用它加载图片。
vi.mock("@tau/plugins", () => ({
  defineI18n: () => ({}),
  useI18n: () => ({ t: (key: string) => key }),
  MediaImage: ({ url, onLoad }: MediaImageProps) => (
    <img src={`blob:${url}`} onLoad={onLoad} />
  ),
}));

const first = { id: "a", url: "tau-collab-local:a" };
const second = { id: "b", url: "tau-collab-local:b" };
let root: ReturnType<typeof createRoot>;
let host: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private notify: ResizeObserverCallback) {}
      observe() {
        this.notify([{ contentRect: { width: 600 } } as ResizeObserverEntry], this);
      }
      disconnect() {}
      unobserve() {}
    },
  );
  host = document.createElement("div");
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function render(
  items: ImageGalleryItem[],
  mode: GalleryMode,
  save?: (items: ImageGalleryItem[]) => void,
) {
  act(() =>
    root.render(
      <GridGallery
        items={items}
        mode={mode}
        onUpdateDimensions={save}
        onItemClick={() => {}}
        onItemDoubleClick={() => {}}
      />,
    ),
  );
  return host.querySelectorAll("img");
}

function load(image: HTMLImageElement, width: number, height: number) {
  Object.defineProperties(image, {
    naturalWidth: { value: width },
    naturalHeight: { value: height },
  });
  image.dispatchEvent(new Event("load"));
}

it.each([GalleryMode.Horizontal, GalleryMode.Vertical])(
  "布局 %i 首次挂载没有尺寸的白板图片，只保存成功加载的真实尺寸并纠正旧占位值",
  (mode) => {
    const failed = { id: "c", url: "tau-collab-local:c" };
    let saved: ImageGalleryItem[] = [];
    const images = render(
      [first, { ...second, width: 100, height: 100 }, failed],
      mode,
      (next) => {
        saved = next;
      },
    );
    load(images[0], 640, 320);
    load(images[1], 200, 300);
    images[2].dispatchEvent(new Event("error"));
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    expect(saved).toEqual([
      { ...first, width: 640, height: 320 },
      { ...second, width: 200, height: 300 },
      failed,
    ]);
  },
);

it("加载结果按最新顺序合并，不恢复已删除图片或覆盖同一位置的新资源", () => {
  const removed = { id: "c", url: "tau-collab-local:c" };
  const replacement = { ...second, url: "tau-collab-local:new" };
  let saved: ImageGalleryItem[] = [];
  const save = (next: ImageGalleryItem[]) => {
    saved = next;
  };
  const images = render([first, second, removed], GalleryMode.Horizontal, save);
  images.forEach((image) => load(image, 640, 320));
  render([replacement, first], GalleryMode.Vertical, save);
  act(() => {
    vi.advanceTimersToNextFrame();
  });
  expect(saved).toEqual([replacement, { ...first, width: 640, height: 320 }]);
});

it("图片加载后、写回前切到只读，保留原始图片数据", () => {
  let saved = [first];
  const images = render(saved, GalleryMode.Horizontal, (next) => {
    saved = next;
  });
  load(images[0], 640, 320);
  render(saved, GalleryMode.Horizontal);
  act(() => {
    vi.advanceTimersToNextFrame();
  });
  expect(saved).toEqual([{ id: "a", url: "tau-collab-local:a" }]);
});
