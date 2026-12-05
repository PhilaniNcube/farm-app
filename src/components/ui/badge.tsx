import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Status variants differ by weight, not colour: the palette is white, gray and dark gray only.
const badgeVariants = cva(
  "inline-flex items-center border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-night bg-night text-white",
        secondary: "border-line-strong bg-surface-strong text-ink",
        success: "border-control bg-paper text-ink-strong",
        warning: "border-ink-strong bg-paper text-ink-strong",
        info: "border-line-strong bg-surface text-muted",
        destructive: "border-night bg-night text-white",
        outline: "border-line-strong bg-paper text-ink",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
