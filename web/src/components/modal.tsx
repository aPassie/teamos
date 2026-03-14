// modal shell + footer + cancel button — overlay, body scroll-lock, correct z-index
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { useScrollLock } from "@/lib/use-scroll-lock";

const SIZES = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-lg" } as const;

export function Modal({
  open,
  onClose,
  title,
  description,
  size = "md",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: keyof typeof SIZES;
  children: ReactNode;
}) {
  useScrollLock(open);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${SIZES[size]} max-h-[90vh] overflow-y-auto overscroll-contain rounded-3xl border border-foreground/10 bg-card p-6 text-foreground shadow-2xl animate-in fade-in zoom-in-95 duration-100`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-heading text-lg font-black uppercase tracking-tight">{title}</h3>
            {description && <p className="mt-1 text-xs text-foreground/50">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 -mt-1 rounded-full p-1 text-foreground/45 transition-all hover:bg-foreground/5 hover:text-foreground/80 cursor-pointer"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ModalFooter({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex justify-end gap-3 border-t border-foreground/5 pt-4">{children}</div>;
}

export function ModalCancelButton({ onClick, children = "Cancel" }: { onClick: () => void; children?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-foreground/10 bg-transparent px-5 py-2.5 text-xs font-extrabold text-foreground/60 transition-all hover:border-foreground/20 hover:bg-foreground/5 cursor-pointer"
    >
      {children}
    </button>
  );
}
