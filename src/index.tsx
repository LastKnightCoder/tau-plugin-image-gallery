import { editorMetrics } from "./metrics";
import { Images } from "lucide-react";
import {
  defineEditorElement,
  defineEditorExtension,
  definePlugin,
  insertSourceBlock,
  type EditorDragPreviewData,
  type PluginEditorExtension,
} from "@tau/plugins";
import Gallery from "./components/Gallery";
import { galleryActions } from "./actions";
import { galleryCodec, galleryToHtml } from "./export";
import { GALLERY_TYPE, GalleryMode, type ImageGalleryElement } from "./types";
import { captureTranslator, messages, t } from "./i18n";

declare const __PLUGIN_META__: { id: string; name: string; version: string };

const OPEN_SETTINGS = "tau.image-gallery.open-settings";
const PREVIEW = "tau.image-gallery.preview";

const actionsOf = (element: unknown) =>
  (element as ImageGalleryElement | undefined)?.type === GALLERY_TYPE
    ? galleryActions.get(element as ImageGalleryElement)
    : undefined;

export const galleryExtension: PluginEditorExtension = defineEditorExtension({
  id: "tau.image-gallery",
  elements: [
    defineEditorElement<ImageGalleryElement>({
      type: GALLERY_TYPE,
      dataVersion: 1,
      kind: "block",
      isVoid: true,
      drag: {
        self: true,
        children: true,
        preview: (element): EditorDragPreviewData => {
          const title = t("block.title");
          const count = element.images.length;
          if (!count) return { label: title, icon: "image" };
          const first = element.images[0];
          const countText = t("settings.imagesCount", { count });
          const firstDesc = first?.desc?.trim();
          return {
            icon: "image",
            thumbnail: first?.url || undefined,
            text: firstDesc || title,
            meta: firstDesc ? `${title} · ${countText}` : countText,
          };
        },
      },
      frame: { keys: { Enter: OPEN_SETTINGS, " ": PREVIEW } },
      resources: [
        { path: "images[].url", kind: "image", alt: "desc", caption: "desc" },
      ],
      render: Gallery,
    }),
  ],
  commands: [
    {
      id: OPEN_SETTINGS,
      title: "编辑图册",
      run: (_editor, ctx) => actionsOf(ctx.element)?.openSettings(),
    },
    {
      id: PREVIEW,
      title: "全屏预览",
      run: (_editor, ctx) => actionsOf(ctx.element)?.preview(),
    },
  ],
  menu: [
    {
      id: OPEN_SETTINGS,
      title: () => t("menu.edit"),
      icon: <Images size={16} />,
      command: OPEN_SETTINGS,
    },
  ],
  blockPanel: (editor) => [
    {
      icon: Images,
      title: t("block.title"),
      keywords: ["image-gallery", "图册", "tuce", "gallery", "画廊", "hualang"],
      description: t("block.description"),
      onClick: (editor) => {
        insertSourceBlock(editor, {
          type: GALLERY_TYPE,
          mode: GalleryMode.Horizontal,
          images: [],
          children: [{ type: "formatted", text: "" }],
        } as ImageGalleryElement);
      },
    },
  ],
  htmlSerializers: [{ type: GALLERY_TYPE, toHtml: galleryToHtml }],
});

export default definePlugin({
  ...__PLUGIN_META__,
  i18n: messages,
  create: () => ({
    activate(context) {
      captureTranslator(context.i18n.t);
    },
  }),
  editorExtensions: [galleryExtension],
  editorMetrics,
  editorCodecs: [galleryCodec],
});
