import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full border border-control bg-paper px-3 py-1 text-sm text-ink-strong transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-control disabled:cursor-not-allowed disabled:bg-surface-strong disabled:opacity-60",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
