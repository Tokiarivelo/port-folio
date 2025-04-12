'use client';

import { menus } from '@/app/lib/constants/menu';
import { usePathname, useRouter } from 'next/navigation';
import {
  PropsWithChildren,
  useMemo,
  useRef,
  useEffect,
  WheelEvent,
  useState,
  useCallback,
} from 'react';

const ScrollWrapper = ({ children }: PropsWithChildren) => {
  const pathname = usePathname();
  const router = useRouter();

  const [isNavigating, setIsNavigating] = useState(false);
  const [lastScrollTime, setLastScrollTime] = useState(0);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const sectionIndex = useMemo(
    () => menus.findIndex((menu) => menu.path === pathname),
    [pathname]
  );

  useEffect(() => {
    // Reset le timeout si le composant est démonté
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const navigateTo = useCallback(
    (index: number) => {
      const selected = menus[index];
      if (!selected || selected.path === pathname) return;

      setIsNavigating(true);
      router.push(selected.path);

      // Débloquer après X ms (temps de transition estimé)
      timeoutRef.current = setTimeout(() => {
        setIsNavigating(false);
      }, 1000); // à ajuster si tes transitions sont plus lentes
    },
    [pathname]
  );

  const handleScroll = useCallback(
    (e: WheelEvent<HTMLDivElement>) => {
      if (isNavigating || sectionIndex === -1) return;

      const currentTime = Date.now();
      if (currentTime - lastScrollTime < 1000) return; // Debounce de 500ms
      setLastScrollTime(currentTime);

      const delta = e.deltaY;

      if (delta > 30 && sectionIndex < menus.length - 1) {
        navigateTo(sectionIndex + 1);
      } else if (delta < -30 && sectionIndex > 0) {
        navigateTo(sectionIndex - 1);
      }
    },
    [isNavigating, sectionIndex]
  );

  return (
    <div
      onWheel={handleScroll}
      className='flex h-full relative overflow-hidden'
    >
      {children}
    </div>
  );
};

export default ScrollWrapper;
