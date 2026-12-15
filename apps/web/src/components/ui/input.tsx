import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "flex h-9.5 w-full min-w-0 rounded-xl border border-border/95 bg-background px-3.5 py-1.5 text-[12.5px] font-normal text-foreground transition-[color,box-shadow,border-color] placeholder:text-muted-foreground/75 hover:border-foreground/25 focus-visible:border-foreground/45 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-foreground/8 aria-invalid:border-destructive aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "flex min-h-[84px] w-full min-w-0 rounded-xl border border-border/95 bg-background px-3.5 py-2.5 text-[12.5px] font-normal text-foreground transition-[color,box-shadow,border-color] placeholder:text-muted-foreground/75 hover:border-foreground/25 focus-visible:border-foreground/45 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-foreground/8 aria-invalid:border-destructive aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
