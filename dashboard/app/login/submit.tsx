"use client";

import { useFormStatus } from "react-dom";
import { GoogleLogo } from "@phosphor-icons/react";
import { btn } from "@/components/ledger";
import { cn } from "@/lib/utils";

export function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={cn(btn.primary, "h-10 w-full justify-center")}>
      <GoogleLogo aria-hidden weight="bold" className="size-4" />
      {pending ? "Opening Google…" : "Sign in with Google"}
    </button>
  );
}
