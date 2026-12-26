let lockCount = 0;
let savedScrollY = 0;
let savedBodyStyles = null;
let savedHtmlOverflow = '';

/**
 * Reference-counted background scroll lock compatible with iOS Safari,
 * Android Chrome, tablets, and desktop browsers.
 */
export function lockBodyScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (lockCount === 0) {
    const body = document.body;
    const html = document.documentElement;
    savedScrollY = window.scrollY || window.pageYOffset || html.scrollTop || 0;
    savedHtmlOverflow = html.style.overflow;
    savedBodyStyles = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
      touchAction: body.style.touchAction
    };

    html.classList.add('modal-scroll-locked');
    body.classList.add('modal-scroll-locked');
    html.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${savedScrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    body.style.touchAction = 'none';
  }

  lockCount += 1;
}

export function unlockBodyScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (lockCount === 0) return;

  lockCount -= 1;
  if (lockCount > 0) return;

  const body = document.body;
  const html = document.documentElement;

  html.classList.remove('modal-scroll-locked');
  body.classList.remove('modal-scroll-locked');
  html.style.overflow = savedHtmlOverflow;

  if (savedBodyStyles) {
    body.style.position = savedBodyStyles.position;
    body.style.top = savedBodyStyles.top;
    body.style.left = savedBodyStyles.left;
    body.style.right = savedBodyStyles.right;
    body.style.width = savedBodyStyles.width;
    body.style.overflow = savedBodyStyles.overflow;
    body.style.touchAction = savedBodyStyles.touchAction;
  } else {
    body.style.position = '';
    body.style.top = '';
    body.style.left = '';
    body.style.right = '';
    body.style.width = '';
    body.style.overflow = '';
    body.style.touchAction = '';
  }

  try {
    window.scrollTo({ top: savedScrollY, behavior: 'instant' });
  } catch {
    window.scrollTo(0, savedScrollY);
  }
}
