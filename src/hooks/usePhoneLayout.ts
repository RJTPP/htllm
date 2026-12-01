import { useEffect, useState, type RefObject } from 'react';

const phoneQuery = '(max-width: 767px), (max-width: 960px) and (max-height: 500px) and (pointer: coarse)';

export function usePhoneLayout() {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(phoneQuery).matches);

  useEffect(() => {
    const media = window.matchMedia(phoneQuery);
    const update = () => setPhone(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  return phone;
}

export function usePhoneKeyboard(shellRef: RefObject<HTMLDivElement>, phone: boolean) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const shell = shellRef.current;
    if (!phone || !viewport || !shell) return;

    let frame = 0;
    const clear = () => {
      shell.style.removeProperty('--phone-height');
      shell.style.removeProperty('--phone-top');
      delete shell.dataset.phoneKeyboardCompact;
    };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (viewport.scale !== 1 || !shell.querySelector('[data-chat-composer] textarea:focus')) {
          clear();
          return;
        }
        shell.style.setProperty('--phone-height', `${viewport.height}px`);
        shell.style.setProperty('--phone-top', `${viewport.offsetTop}px`);
        const shortWithKeyboard = viewport.height < 360 && window.innerHeight - viewport.height > 60;
        shell.toggleAttribute('data-phone-keyboard-compact', shortWithKeyboard);
      });
    };

    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    shell.addEventListener('focusin', update);
    shell.addEventListener('focusout', update);
    update();

    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      shell.removeEventListener('focusin', update);
      shell.removeEventListener('focusout', update);
      clear();
    };
  }, [phone, shellRef]);
}
