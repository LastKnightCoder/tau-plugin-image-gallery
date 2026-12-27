import { useEffect, useState } from "react";
import {
  Columns3,
  GalleryHorizontalEnd,
  ImagePlus,
  Images,
  Maximize2,
  MoreHorizontal,
  Rows3,
} from "lucide-react";
import { Button, Dialog, DialogBody, cn } from "@tau/ui";
import {
  BlockToolbar,
  BlockToolbarButton,
  BlockToolbarGap,
  useElement,
  useI18n,
  useMediaAppearance,
  useMediaViewer,
  type EditorElementRenderProps,
} from "@tau/plugins";
import {
  GalleryMode,
  type GallerySetting,
  type ImageGalleryElement,
} from "../types";
import { galleryActions } from "../actions";
import { messages, type MessageKey } from "../i18n";
import GridGallery from "./GridGallery";
import SwipeGallery from "./SwipeGallery";
import { GallerySettings } from "./GallerySettings";

const LAYOUTS = [
  { mode: GalleryMode.Horizontal, label: "layout.horizontal", Icon: Rows3 },
  { mode: GalleryMode.Vertical, label: "layout.vertical", Icon: Columns3 },
  { mode: GalleryMode.Inline, label: "layout.carousel", Icon: GalleryHorizontalEnd },
] as const satisfies readonly { mode: GalleryMode; label: MessageKey; Icon: typeof Rows3 }[];

const settingOf = ({
  type: _type,
  children: _children,
  ...setting
}: ImageGalleryElement) => setting as GallerySetting;

/** 外框负责点选、右键菜单、删除与添加段落；这里只渲染图册内容、属性条与编辑弹窗 */
export default function Gallery({
  element,
}: EditorElementRenderProps<ImageGalleryElement>) {
  const { t } = useI18n(messages);
  const { readOnly, selected, update, openMenu } = useElement(element);
  const openViewer = useMediaViewer(element);
  const appearance = useMediaAppearance();
  const [editing, setEditing] = useState<GallerySetting | null>(null);
  const { mode, images, wider } = element;
  const borderRadius =
    element.borderRadius ?? appearance?.borderRadius ?? "none";
  const shadow = element.shadow ?? appearance?.shadow ?? "none";

  const openSettings = () => {
    if (!readOnly) setEditing(settingOf(element));
  };
  const preview = (index = 0) => openViewer(index);

  // 选中时的 Enter / 空格经外框按键命令找到这里
  useEffect(() => {
    galleryActions.set(element, { openSettings, preview });
    return () => {
      galleryActions.delete(element);
    };
  });

  useEffect(() => {
    if (readOnly) setEditing(null);
  }, [readOnly]);

  const save = () => {
    if (!editing || readOnly) return;
    // 编辑弹窗打开期间，原图可能已加载并补齐尺寸。
    const current = new Map(images.map((item) => [item.id, item]));
    update({
      ...editing,
      images: editing.images.map((item) => {
        const latest = current.get(item.id);
        return latest?.url === item.url ? latest : item;
      }),
    });
    setEditing(null);
  };

  const layoutProps = {
    items: images,
    borderRadius,
    shadow,
    // 只读时单击直接预览；编辑时单击只选中（外框处理），双击预览
    onItemClick: (index: number) => {
      if (readOnly) preview(index);
    },
    onItemDoubleClick: preview,
  };

  // 白板的自适应内容框依赖子元素的固有宽度，容器查询默认会将它折叠为零。
  return (
    <div
      className="ig:@container"
      style={{ containIntrinsicInlineSize: "280px" }}
    >
    <div
      className={cn(
        "ig:relative",
        wider && "ig:@min-[60rem]:w-[calc(100%+10em)] ig:@min-[60rem]:-translate-x-[5em]",
      )}
    >
      {images.length > 0 ? (
        <div className={cn(!readOnly && !selected && "ig:cursor-pointer")}>
          {!readOnly && selected && (
            <BlockToolbar label={t("toolbar.properties")}>
              {LAYOUTS.map(({ mode: value, label, Icon }) => (
                <BlockToolbarButton
                  key={value}
                  title={t(label)}
                  icon={<Icon size={15} />}
                  active={mode === value}
                  onClick={() => update({ mode: value })}
                />
              ))}
              <BlockToolbarGap />
              <BlockToolbarButton
                title={t("toolbar.editImage")}
                shortcut="Enter"
                label={t("toolbar.editImage")}
                icon={<Images size={15} />}
                onClick={openSettings}
              />
              <BlockToolbarButton
                title={t("toolbar.preview")}
                shortcut="Space"
                icon={<Maximize2 size={15} />}
                onClick={() => preview()}
              />
              <BlockToolbarGap />
              <BlockToolbarButton
                title={t("toolbar.more")}
                icon={<MoreHorizontal size={15} />}
                onClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  openMenu({ x: rect.left, y: rect.bottom + 6 });
                }}
              />
            </BlockToolbar>
          )}
          {mode === GalleryMode.Inline ? (
            <SwipeGallery {...layoutProps} objectFit={element.objectFit} />
          ) : (
            <GridGallery
              {...layoutProps}
              mode={mode}
              columnCount={element.columnCount}
              height={element.height}
              margins={element.margins}
              lastRow={element.lastRow}
              onUpdateDimensions={
                readOnly ? undefined : (images) => update({ images })
              }
            />
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={readOnly}
          onClick={openSettings}
          className="ig:text-tau-body ig:flex ig:w-full ig:cursor-pointer ig:items-center ig:justify-center ig:gap-2.5 ig:rounded-[12px] ig:border-none ig:bg-[var(--ed-bg-surface)] ig:py-10 ig:text-[var(--ed-text-secondary)] ig:shadow-[0_0_0_1px_var(--ed-border)] ig:transition-colors ig:hover:bg-[var(--ed-bg-hover)] ig:disabled:cursor-default"
        >
          <ImagePlus size={17} />
          {t("empty.addImages")}
        </button>
      )}
      <Dialog
        open={!!editing && !readOnly}
        onOpenChange={(next) => !next && setEditing(null)}
        title={t("dialog.title")}
        width={720}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setEditing(null)}
            >
              {t("action.cancel")}
            </Button>
            <Button variant="primary" size="sm" onClick={save}>
              {t("action.confirm")}
            </Button>
          </>
        }
      >
        <DialogBody>
          {editing && (
            <GallerySettings setting={editing} onSettingChange={setEditing} />
          )}
        </DialogBody>
      </Dialog>
    </div>
    </div>
  );
}
