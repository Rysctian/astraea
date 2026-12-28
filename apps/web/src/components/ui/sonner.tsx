import { CircleCheck, Info, Loader2, OctagonX, TriangleAlert } from "lucide-react";
import type { CSSProperties } from "react";
import { Toaster as Sonner, type ToasterProps, toast } from "sonner";
import { useTheme } from "@/lib/theme";

function Toaster({ ...props }: ToasterProps) {
  const { resolvedTheme } = useTheme();
  return (
    <Sonner
      theme={resolvedTheme}
      position="bottom-right"
      richColors
      closeButton
      className="toaster group"
      icons={{
        success: <CircleCheck className="size-4" aria-hidden="true" />,
        info: <Info className="size-4" aria-hidden="true" />,
        warning: <TriangleAlert className="size-4" aria-hidden="true" />,
        error: <OctagonX className="size-4" aria-hidden="true" />,
        loading: <Loader2 className="size-4 animate-spin" aria-hidden="true" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "group toast font-sans shadow-lg border border-border rounded-lg text-xs leading-snug",
          title: "font-medium text-xs",
          description: "text-[11px] opacity-90",
          actionButton: "bg-primary text-primary-foreground font-medium text-xs",
          cancelButton: "bg-muted text-muted-foreground font-medium text-xs",
        },
      }}
      {...props}
    />
  );
}

export { Toaster, toast };
