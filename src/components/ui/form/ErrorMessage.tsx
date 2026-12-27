import { CircleAlert } from "lucide-react";
import React from "react";

import { cn } from "@/lib/utils";

const ErrorMessage = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement> & {
    error?: string;
  }
>(({ className, children, error, ...props }, ref) => {
  const body = error ?? children;

  if (!body) {
    return null;
  }

  return (
    <p
      ref={ref}
      role="alert"
      className={cn(
        "flex items-start gap-1.5 text-xs font-medium leading-[18px] text-[var(--vms-danger)]",
        className,
      )}
      {...props}
    >
      <CircleAlert
        aria-hidden="true"
        className="mt-0.5 h-3.5 w-3.5 shrink-0"
      />
      <span>{body}</span>
    </p>
  );
});
ErrorMessage.displayName = "ErrorMessage";

export { ErrorMessage };
