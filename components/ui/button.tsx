"use client";

import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/button-class";
import { forwardRef, ButtonHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/** Inside a form it shows that the press was taken, and cannot be pressed twice. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "sm", className, children, disabled, ...props }, ref) => {
    const { pending } = useFormStatus();
    return (
      <button
        ref={ref}
        disabled={disabled || pending}
        className={buttonClass(variant, size, className)}
        {...props}
      >
        {pending ? "Working..." : children}
      </button>
    );
  },
);

Button.displayName = "Button";
