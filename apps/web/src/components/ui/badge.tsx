import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "bg-muted text-muted-foreground",
        blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
        emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
        amber: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
        rose: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300",
        purple: "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export function Badge({
  className,
  variant,
  dotColor,
  children,
  ...props
}: HTMLAttributes<HTMLSpanElement> &
  VariantProps<typeof badgeVariants> & {
    dotColor?: string;
  }) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dotColor ? (
        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotColor)} aria-hidden="true" />
      ) : null}
      {children}
    </span>
  );
}
