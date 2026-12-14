import type { ComponentProps } from "react";

type CardProps = ComponentProps<"div">;

export function Card({ className = "", ...props }: CardProps) {
  return (
    <div
      {...props}
      className={`flex min-w-0 flex-col gap-gutter-lg rounded-lg border border-outline-variant bg-surface-container-low p-gutter-lg text-on-surface inset-shadow-specular ${className}`}
    />
  );
}

export function CardHeader({ className = "", ...props }: CardProps) {
  return <div {...props} className={`grid min-w-0 gap-1 ${className}`} />;
}

export function CardBody({ className = "", ...props }: CardProps) {
  return <div {...props} className={`min-w-0 flex-1 ${className}`} />;
}

export function CardFooter({ className = "", ...props }: CardProps) {
  return (
    <div
      {...props}
      className={`flex flex-wrap items-center gap-3 border-t border-outline-variant pt-5 ${className}`}
    />
  );
}
