import type { ComponentProps } from "react";

type CardSectionProps = ComponentProps<"div">;

const toneClasses = {
  default: "border-outline-variant bg-surface-container-low",
  highlight: "border-outline bg-surface-container-high",
};

type CardProps = CardSectionProps & {
  tone?: keyof typeof toneClasses;
};

export function Card({
  className = "",
  tone = "default",
  ...props
}: CardProps) {
  return (
    <div
      {...props}
      className={`flex min-w-0 flex-col gap-gutter-lg rounded-lg border p-gutter-lg text-on-surface inset-shadow-specular ${toneClasses[tone]} ${className}`}
    />
  );
}

export function CardHeader({ className = "", ...props }: CardSectionProps) {
  return <div {...props} className={`grid min-w-0 gap-1 ${className}`} />;
}

export function CardBody({ className = "", ...props }: CardSectionProps) {
  return <div {...props} className={`min-w-0 flex-1 ${className}`} />;
}

export function CardFooter({ className = "", ...props }: CardSectionProps) {
  return (
    <div
      {...props}
      className={`flex flex-wrap items-center gap-3 border-t border-outline-variant pt-5 ${className}`}
    />
  );
}
