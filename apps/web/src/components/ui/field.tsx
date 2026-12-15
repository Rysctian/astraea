import type { HTMLAttributes, LabelHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function FieldGroup({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-5", className)} {...props} />;
}

export function Field({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("grid gap-1.5", className)} {...props} />;
}

export function FieldLabel({
  className,
  children,
  required,
  optional,
  ...props
}: LabelHTMLAttributes<HTMLLabelElement> & {
  required?: boolean;
  optional?: boolean;
}) {
  const labelEl = (
    // biome-ignore lint/a11y/noLabelWithoutControl: Reusable label primitive paired via htmlFor by caller
    <label
      className={cn(
        "text-[12.5px] font-medium leading-none text-foreground peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
        className,
      )}
      {...props}
    >
      {children}
    </label>
  );

  if (!required && !optional) {
    return labelEl;
  }

  return (
    <div className="flex items-baseline justify-between gap-2">
      {labelEl}
      <span className="text-[11.5px] font-normal leading-none text-muted-foreground">
        {required ? "Required" : "Optional"}
      </span>
    </div>
  );
}

export function FieldDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-[11.5px] font-normal leading-relaxed text-muted-foreground", className)}
      {...props}
    />
  );
}

export function FieldError({
  message,
  className,
  ...props
}: HTMLAttributes<HTMLParagraphElement> & { message?: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <p
      role="alert"
      className={cn("text-[11.5px] font-normal text-destructive", className)}
      {...props}
    >
      {message}
    </p>
  );
}
