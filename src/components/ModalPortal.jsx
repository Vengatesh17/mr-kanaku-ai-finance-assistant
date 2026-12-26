import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { lockBodyScroll, unlockBodyScroll } from '../utils/bodyScrollLock';

/**
 * Renders modal dialogs into document.body via React Portal so transformed/filtered
 * ancestors can never break position: fixed on mobile browsers, and locks
 * background scrolling with reference counting while mounted.
 */
export default function ModalPortal({ children, lockScroll = true }) {
  useEffect(() => {
    if (!lockScroll) return undefined;
    lockBodyScroll();
    return () => {
      unlockBodyScroll();
    };
  }, [lockScroll]);

  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}
