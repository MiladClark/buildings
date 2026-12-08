"use client";
import { createContext, useContext, useState, useTransition } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, LoaderCircle, Plus, CircleCheck, CircleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { focusDialogOnTouch } from "@/lib/mobile-viewport";
import { assertActionSuccess, actionErrorMessage } from "@/lib/action-result";

const ModalCloseContext = createContext<(() => void) | null>(null);
const ModalDepthContext = createContext(0);

export function ActionForm({
  action,
  children,
  className,
  success = "اطلاعات با موفقیت ذخیره شد.",
  onSuccess,
  closeOnSuccess = true,
}: {
  action: (form: FormData) => Promise<unknown>;
  children: React.ReactNode;
  className?: string;
  success?: string;
  onSuccess?: () => void;
  closeOnSuccess?: boolean;
}) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const closeModal = useContext(ModalCloseContext);
  return (
    <form
      className="action-form min-w-0"
      action={(form) =>
        start(async () => {
          setMessage("");
          try {
            assertActionSuccess(await action(form));
            toast.success(success);
            onSuccess?.();
            if (closeOnSuccess) closeModal?.();
          } catch (e) {
            const msg = actionErrorMessage(e);
            setMessage(msg);
            toast.error(msg);
          }
        })
      }
    >
      <fieldset
        disabled={pending}
        className={cn("action-form-fields", className)}
      >
        {children}
      </fieldset>
      {pending && (
        <p
          role="status"
          className="col-span-full flex items-center gap-2 text-xs text-muted-foreground"
        >
          <LoaderCircle size={15} className="animate-spin" />
          در حال ذخیره...
        </p>
      )}
      {message && (
        <p
          role="alert"
          className="col-span-full flex items-center gap-2 text-xs text-destructive"
        >
          <CircleAlert size={16} />
          {message}
        </p>
      )}
    </form>
  );
}
export function FormModal({
  title,
  description,
  trigger,
  children,
  initialOpen = false,
  onClose,
  contentClassName,
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
  onCloseAutoFocus,
}: {
  title: string;
  description: string;
  trigger?: React.ReactNode;
  children: React.ReactNode;
  initialOpen?: boolean;
  onClose?: () => void;
  contentClassName?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const [localOpen, setOpen] = useState(initialOpen);
  const depth = useContext(ModalDepthContext);
  const open = controlledOpen ?? localOpen;
  const changeOpen = (value: boolean) => {
    setOpen(value);
    onOpenChange?.(value);
    if (!value) onClose?.();
  };
  const overlayZ = depth > 0 ? "z-[60] bg-black/55" : "z-40 bg-black/45";
  const contentZ = depth > 0 ? "z-[70]" : "z-50";
  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      {!hideTrigger && (
        <Dialog.Trigger asChild>
          {trigger || (
            <Button>
              <Plus size={16} />
              {title}
            </Button>
          )}
        </Dialog.Trigger>
      )}
      <Dialog.Portal>
        <Dialog.Overlay
          className={cn(
            "motion-overlay fixed inset-0 backdrop-blur-[2px]",
            overlayZ,
          )}
        />
        <Dialog.Content
          onOpenAutoFocus={focusDialogOnTouch}
          onCloseAutoFocus={onCloseAutoFocus}
          dir="rtl"
          className={cn(
            "mobile-form-dialog motion-dialog fixed left-1/2 top-1/2 max-h-[88dvh] w-[calc(100%-28px)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl",
            contentZ,
            contentClassName,
          )}
        >
          <Dialog.Title className="pe-8 text-base font-bold">{title}</Dialog.Title>
          {description && (
            <Dialog.Description className="mb-5 mt-1.5 pe-8 text-xs leading-6 text-muted-foreground">
              {description}
            </Dialog.Description>
          )}
          <Dialog.Close
            aria-label="بستن پنجره"
            className="absolute left-4 top-4 inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X size={18} />
          </Dialog.Close>
          <ModalDepthContext.Provider value={depth + 1}>
            <ModalCloseContext.Provider value={() => changeOpen(false)}>
              {children}
            </ModalCloseContext.Provider>
          </ModalDepthContext.Provider>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function ActionButton({
  action,
  children,
  variant = "outline",
  confirm,
  ariaLabel,
  title,
  className,
  size = "sm",
  success = "عملیات با موفقیت انجام شد.",
}: {
  action: () => Promise<unknown>;
  children: React.ReactNode;
  variant?: "outline" | "default" | "ghost" | "destructive";
  confirm?: string;
  ariaLabel?: string;
  title?: string;
  className?: string;
  size?: ButtonProps["size"];
  success?: string;
}) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const run = () =>
    start(async () => {
      setError("");
      try {
        assertActionSuccess(await action());
        toast.success(success);
        setOpen(false);
      } catch (e) {
        const message = actionErrorMessage(e);
        setError(message);
        toast.error(message);
      }
    });
  return (
    <>
      <Button
        variant={variant}
        size={size}
        disabled={pending}
        aria-label={ariaLabel}
        title={title}
        className={className}
        onClick={() => (confirm ? setOpen(true) : run())}
      >
        {pending ? <LoaderCircle className="animate-spin" size={14} /> : null}
        {children}
      </Button>
      {confirm && (
        <Dialog.Root
          open={open}
          onOpenChange={(value) => {
            if (!pending) setOpen(value);
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay className="motion-overlay fixed inset-0 z-[80] bg-black/55 backdrop-blur-[2px]" />
            <Dialog.Content
              dir="rtl"
              onEscapeKeyDown={(event) => {
                if (pending) event.preventDefault();
              }}
              onPointerDownOutside={(event) => {
                if (pending) event.preventDefault();
              }}
              className="motion-dialog fixed left-1/2 top-1/2 z-[85] w-[calc(100%-28px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-2xl"
            >
              <Dialog.Title className="text-lg font-bold">
                تأیید عملیات
              </Dialog.Title>
              <Dialog.Description className="my-5 text-sm leading-7 text-muted-foreground">
                {confirm}
              </Dialog.Description>
              {error && (
                <p
                  role="alert"
                  className="mb-5 rounded-lg bg-destructive/10 p-3 text-xs leading-7 text-destructive"
                >
                  {error}
                </p>
              )}
              <div className="flex gap-3">
                <Button onClick={run} disabled={pending}>
                  تأیید و ادامه
                </Button>
                <Dialog.Close asChild>
                  <Button disabled={pending} variant="outline">
                    انصراف
                  </Button>
                </Dialog.Close>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </>
  );
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center px-5 py-8 text-center">
      <span className="mb-3 rounded-xl bg-muted p-3 text-muted-foreground">
        <CircleCheck size={25} strokeWidth={1.75} />
      </span>
      <p className="text-sm font-medium">{title}</p>
      <p className="mb-4 mt-2 max-w-sm text-xs leading-6 text-muted-foreground">
        {description}
      </p>
      {action}
    </div>
  );
}
