import { cn } from "cn";
import { MessageSquareText } from "lucide-react";

type LogoProps = {
  variant?: "dark" | "light";
  className?: string;
};

export function Logo({ variant = "dark", className }: LogoProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-lg font-semibold tracking-tight",
        variant === "light" ? "text-white" : "text-foreground",
        className
      )}
    >
      <span className="flex size-8 items-center justify-center rounded-lg bg-brand-pink text-brand-navy">
        <MessageSquareText className="size-4" aria-hidden />
      </span>
      FeedbackHub
    </span>
  );
}