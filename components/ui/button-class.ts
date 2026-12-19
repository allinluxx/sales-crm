// One look for every button, and for links that act as buttons: quiet and flat, with a slightly
// heavier bottom edge. A blue dot marks the main action; row actions are just blue words.
import { cn } from "@/lib/utils";

const boxed = "border border-b-2 border-[#c7c7cc] bg-white text-ink hover:border-brand dark:border-[#545458]";
const variants = {
  primary: `${boxed} before:size-[7px] before:shrink-0 before:rounded-full before:bg-brand before:content-['']`,
  secondary: boxed,
  quiet: "text-brand-800 hover:bg-brand-50",
  destructive: "text-red-700 hover:bg-red-500/10",
};
const sizes = { sm: "h-9 px-4 text-[13px]", md: "h-10 px-5 text-sm" };

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

export const buttonClass = (variant: ButtonVariant = "primary", size: ButtonSize = "sm", className?: string) =>
  cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 disabled:opacity-50 max-sm:min-h-11",
    variants[variant],
    sizes[size],
    className,
  );
