"use client";
import { ChevronLeft, ChevronRight, Expand, ImageOff, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cycleDialogFocus, focusWithinViewport } from "@/lib/focus";
import { useDialogBackdrop } from "@/lib/use-dialog-backdrop";
import type { PublishedProduct } from "./dal";
import type { KeyboardEvent, ReactNode, RefObject } from "react";

type GalleryProps = { images: PublishedProduct["images"]; name: string };
type ZoomDialogProps = {
  dialog: RefObject<HTMLDialogElement | null>;
  image: GalleryProps["images"][number];
  alt: string;
  name: string;
  onFailure: (src: string) => void;
  onNavigate: (event: KeyboardEvent) => void;
  children: ReactNode;
};
type ThumbnailsProps = {
  images: GalleryProps["images"][number][];
  index: number;
  onSelect: (index: number) => void;
  onFailure: (src: string) => void;
  onNavigate: (event: KeyboardEvent) => void;
};
type ControlsProps = {
  count: number;
  index: number;
  onMove: (step: number) => void;
};

export function Gallery({ images, name }: GalleryProps) {
  const {
    available,
    index,
    image,
    count,
    select,
    move,
    navigate,
    discard,
    dialog,
  } = useGallery(images);
  const controls = <Controls count={count} index={index} onMove={move} />;
  const alt =
    image?.kind === "illustration"
      ? "Ilustração da categoria"
      : `${name} · imagem ${index + 1}`;
  return (
    <section tabIndex={-1} aria-label="Galeria" className="grid min-w-0 gap-3">
      <Card>
        {image ? (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={`Ampliar imagem ${index + 1} de ${name}`}
            className="relative grid aspect-square w-full place-items-center rounded-md border border-outline-variant bg-surface p-2"
            onKeyDown={navigate}
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              dialog.current?.showModal();
            }}
          >
            <Image
              src={image.src}
              onError={() => discard(image.src)}
              alt={alt}
              width={600}
              height={600}
              sizes="(min-width: 1280px) 560px, (min-width: 768px) 45vw, 90vw"
              preload={index === 0}
              className="aspect-square w-full rounded-sm object-contain"
            />
            <span className="absolute right-3 bottom-3 rounded-full border border-outline bg-surface-container p-3">
              <Expand aria-hidden="true" size={18} />
            </span>
          </button>
        ) : (
          <MissingImage />
        )}
        {count > 1 && (
          <Thumbnails
            images={available}
            index={index}
            onSelect={select}
            onNavigate={navigate}
            onFailure={discard}
          />
        )}
      </Card>
      {image && (
        <>
          <p className="text-center text-label-sm text-on-surface-variant">
            {image.kind === "photo" ? "Foto do produto" : "Imagem ilustrativa"}{" "}
            · {image.source}
          </p>
          <ZoomDialog
            dialog={dialog}
            image={image}
            alt={alt}
            name={name}
            onNavigate={navigate}
            onFailure={discard}
          >
            {controls}
          </ZoomDialog>
        </>
      )}
    </section>
  );
}

function Controls({ count, index, onMove }: ControlsProps) {
  if (count < 2) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button
        tone="neutral"
        aria-label="Imagem anterior"
        onClick={() => onMove(-1)}
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <span aria-live="polite" className="font-mono text-mono-sm">
        {index + 1} de {count}
      </span>
      <Button
        tone="neutral"
        aria-label="Próxima imagem"
        onClick={() => onMove(1)}
      >
        <ChevronRight aria-hidden="true" />
      </Button>
    </div>
  );
}

function Thumbnails({
  images,
  index,
  onSelect,
  onNavigate,
  onFailure,
}: ThumbnailsProps) {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {images.map((item, i) => (
        <button
          key={item.src}
          type="button"
          aria-label={`Mostrar imagem ${i + 1}`}
          aria-pressed={index === i}
          onClick={() => onSelect(i)}
          onKeyDown={onNavigate}
          className="rounded-md border-2 border-outline-variant bg-surface p-1 aria-pressed:border-primary"
        >
          <Image
            src={item.src}
            onError={() => onFailure(item.src)}
            alt=""
            width={64}
            height={64}
            className="aspect-square object-contain"
          />
        </button>
      ))}
    </div>
  );
}
function ZoomDialog({
  dialog,
  image,
  alt,
  name,
  onNavigate,
  onFailure,
  children,
}: ZoomDialogProps) {
  const backdrop = useDialogBackdrop(() => dialog.current?.close());
  return (
    <dialog
      ref={dialog}
      data-product-gallery
      closedby="any"
      aria-label={`Imagens de ${name}`}
      className="fixed inset-0 m-auto max-h-dvh w-full max-w-4xl rounded-lg bg-surface text-on-surface"
      {...backdrop}
      onKeyDown={(event) => {
        cycleDialogFocus(event);
        onNavigate(event);
      }}
    >
      <div className="flex max-h-dvh flex-col items-center gap-2 p-3">
        <Button
          tone="neutral"
          className="self-end"
          onClick={() => dialog.current?.close()}
        >
          <X size={18} aria-hidden="true" />
          Fechar
        </Button>
        <Image
          src={image.src}
          onError={() => onFailure(image.src)}
          alt={alt}
          width={1200}
          height={1200}
          sizes="(min-width: 1024px) 80vh, 95vw"
          className="aspect-square min-h-24 w-full max-w-4xl object-contain"
        />
        {children}
      </div>
    </dialog>
  );
}

function MissingImage() {
  return (
    <p className="flex aspect-square flex-col items-center justify-center gap-3 text-body-sm text-on-surface-variant">
      <ImageOff aria-hidden="true" size={42} />
      Imagem indisponível
    </p>
  );
}

function useGallery(images: GalleryProps["images"]) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [selected, setSelected] = useState<string>();
  const available = images.filter((image) => !failed.includes(image.src));
  const count = available.length;
  function position(src: string | undefined) {
    return Math.max(
      0,
      available.findIndex((item) => item.src === src),
    );
  }
  const index = position(selected);
  const image = available[index];
  function discard(src: string) {
    const modal = dialog.current;
    if (src === image?.src && modal?.open) {
      modal.close();
      if (count === 1) focusWithinViewport(modal.closest("section"));
    }
    setFailed((previous) =>
      previous.includes(src) ? previous : [...previous, src],
    );
  }
  function select(index: number) {
    setSelected(available[index]?.src);
  }
  function move(step: number) {
    if (count > 1)
      setSelected(
        (previous) =>
          available[(position(previous) + step + count) % count]?.src,
      );
  }
  function navigate(event: KeyboardEvent) {
    if (
      count < 2 ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey
    )
      return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    }
  }
  return {
    available,
    index,
    image,
    count,
    dialog,
    discard,
    select,
    move,
    navigate,
  };
}
