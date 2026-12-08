"use client";

import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { CircleHelp } from "lucide-react";

/** Clickable '?' popover that drops cleanly beneath the icon with plain Persian guidance. */
export function FieldHint({
  label,
  title,
  children,
}: {
  label: string;
  title?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`راهنمای ${label}`}
          aria-expanded={open}
          className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-primary focus-visible:text-primary data-[state=open]:bg-secondary data-[state=open]:text-primary"
        >
          <CircleHelp size={15} strokeWidth={2} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          dir="rtl"
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={16}
          className="motion-pop z-[95] w-[min(19rem,calc(100vw-32px))] rounded-xl border border-border bg-card p-3.5 text-right text-xs leading-6 text-foreground shadow-xl outline-none"
        >
          {title && (
            <p className="mb-1 text-xs font-semibold text-foreground">{title}</p>
          )}
          <div className="text-[11.5px] leading-6 text-muted-foreground">
            {children}
          </div>
          <Popover.Arrow className="fill-card stroke-border" width={12} height={6} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
