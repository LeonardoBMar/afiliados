"use client";
import { ChevronLeft, ChevronRight, Expand, ImageOff, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cycleDialogFocus } from "@/lib/focus";
import { useDialogBackdrop } from "@/lib/use-dialog-backdrop";
import type { PublishedProduct } from "./dal";
import type { KeyboardEvent, ReactNode, RefObject } from "react";

type GalleryProps = { images: PublishedProduct["images"]; name: string };
type ZoomDialogProps = {
  dialog: RefObject<HTMLDialogElement | null>;
  image: GalleryProps["images"][number];
  alt: string;
  name: string;
  navigate: (event: KeyboardEvent) => void;
  children: ReactNode;
};
type ThumbnailsProps = {
  images: GalleryProps["images"];
  index: number;
  select: (index: number) => void;
  navigate: (event: KeyboardEvent) => void;
};
type ControlsProps = {
  count: number;
  index: number;
  select: (index: number) => void;
};

export function Gallery({ images, name }: GalleryProps) {
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);

  const image = images[index] ?? images[0];
  const count = images.length;
  function navigate(event: KeyboardEvent) {
    if (count < 2) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const step = event.key === "ArrowRight" ? 1 : -1;
      setIndex((previous) => (previous + step + count) % count);
    }
  }
  const controls = <Controls count={count} index={index} select={setIndex} />;
  const alt =
    image?.kind === "illustration"
      ? "Ilustração da categoria"
      : `${name} · imagem ${index + 1}`;
  return (
    <section aria-label="Galeria" className="grid min-w-0 gap-3">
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
            images={images}
            index={index}
            select={setIndex}
            navigate={navigate}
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
            navigate={navigate}
          >
            {controls}
          </ZoomDialog>
        </>
      )}
    </section>
  );
}

function Controls({ count, index, select }: ControlsProps) {
  if (count < 2) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button
        tone="neutral"
        aria-label="Imagem anterior"
        onClick={() => select((index + count - 1) % count)}
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <span aria-live="polite" className="font-mono text-mono-sm">
        {index + 1} de {count}
      </span>
      <Button
        tone="neutral"
        aria-label="Próxima imagem"
        onClick={() => select((index + 1) % count)}
      >
        <ChevronRight aria-hidden="true" />
      </Button>
    </div>
  );
}

function Thumbnails({ images, index, select, navigate }: ThumbnailsProps) {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {images.map((item, i) => (
        <button
          key={item.src}
          type="button"
          aria-label={`Mostrar imagem ${i + 1}`}
          aria-pressed={index === i}
          onClick={() => select(i)}
          onKeyDown={navigate}
          className="rounded-md border-2 border-outline-variant bg-surface p-1 aria-pressed:border-primary"
        >
          <Image
            src={item.src}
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
  navigate,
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
        navigate(event);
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
