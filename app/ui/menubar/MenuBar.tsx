'use client';

import React, { useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { menus } from '@/app/lib/constants/menu';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

export default function MenuBar() {
  const containerRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  const selectedMenu = useMemo(
    () => menus.find((m) => m.path === pathname),
    [pathname, menus]
  );

  const firstRenderRef = useRef(true);
  const firstRenderIndicatorRef = useRef(true);

  // Animation du fond du menu
  useEffect(() => {
    if (containerRef.current && selectedMenu) {
      if (firstRenderRef.current) {
        gsap.set(containerRef.current, {
          backgroundColor: selectedMenu.backgoundColor,
        });
        firstRenderRef.current = false;
      } else {
        gsap.to(containerRef.current, {
          backgroundColor: selectedMenu.backgoundColor,
          duration: 0.5,
        });
      }
    }
  }, [selectedMenu]);

  // scroll catcher
  useLayoutEffect(() => {
    const sectionIndex = menus.findIndex(
      (section) => section.path === pathname.substring(1)
    );

    const navigateToSection = (index: number) => {
      const selectedSection = menus[index];

      if (selectedSection) {
        router.push(selectedSection.path);
      }
    };

    // Gestionnaire d'événement pour la molette
    const handleWheel = (e: WheelEvent) => {
      if (sectionIndex === -1) {
        return;
      }
      const delta = e.deltaY; // Direction du défilement

      if (delta > 0 && sectionIndex < menus.length - 1) {
        // Défilement vers le bas
        navigateToSection(sectionIndex + 1);
      } else if (delta < 0 && sectionIndex > 0) {
        // Défilement vers le haut
        navigateToSection(sectionIndex - 1);
      }
    };

    window.addEventListener('wheel', handleWheel); // Ajoute l'écouteur d'événement

    return () => {
      window.removeEventListener('wheel', handleWheel);
    };
  }, []);

  // Animation de l'indicateur
  useEffect(() => {
    if (selectedMenu && containerRef.current && indicatorRef.current) {
      const selectedElement: HTMLDivElement | null =
        containerRef.current.querySelector(
          `[data-path="${selectedMenu.path}"]`
        );

      if (selectedElement) {
        const { offsetLeft, offsetWidth, offsetHeight } = selectedElement;

        if (firstRenderIndicatorRef.current) {
          gsap.set(indicatorRef.current, {
            left: offsetLeft,
            width: offsetWidth,
            height: offsetHeight,
            backgroundColor: selectedMenu.mainColor,
          });
          firstRenderIndicatorRef.current = false;
        } else {
          gsap.to(indicatorRef.current, {
            left: offsetLeft,
            width: offsetWidth,
            height: offsetHeight,
            backgroundColor: selectedMenu.mainColor,
            duration: 1,
            ease: 'power2.out',
          });
        }
      }
    }
  }, [selectedMenu]);

  return (
    <div className='absolute top-0 w-full flex flex-row justify-center z-50'>
      <nav
        ref={containerRef}
        className=' shadow-md relative flex flex-row items-center text-white m-5 transition-all p-2 rounded-full text-sm'
      >
        {/* Indicateur animé */}
        <div
          ref={indicatorRef}
          className='indicator absolute rounded-full z-1'
        />

        {menus.map(({ title, path, color, mainColor, backgoundColor }) => (
          <div
            className='px-5 z-2 py-2 mx-2 menu rounded-full bg-transparent transition transform will-change-transform delay-150 duration-300 ease-in-out hover:shadow-xl hover:scale-110'
            key={title}
            data-color={color}
            data-bg-color={backgoundColor}
            data-main-color={mainColor}
            data-path={path}
          >
            <Link href={path}>{title}</Link>
          </div>
        ))}
      </nav>
    </div>
  );
}
