import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface ModalPortalProps {
  children: ReactNode;
}

/** Renders modal overlays into document.body so they always layer above BottomNav and Header. */
export function ModalPortal({ children }: ModalPortalProps) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}
