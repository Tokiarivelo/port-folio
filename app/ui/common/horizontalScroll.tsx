'use client';

import React, { useRef, useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import BackgroundLayer from './backgroundLayer';
import { usePathname, useRouter } from 'next/navigation';
import { useScrollStore } from '@/app/store/useScrollStore';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

interface HorizontalScrollProps {
  sections: {
    id: string;
    bg: string;
    title: string;
    color: string;
  }[];
}

export default function HorizontalScroll({ sections }: HorizontalScrollProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollWrapperRef = useRef<HTMLDivElement>(null);
  const { lastX, setLastX } = useScrollStore(); // 🔥 Utilisation de Zustand
  const pathname = usePathname();
  const router = useRouter();

  // execution avant le print sur ecran
  useLayoutEffect(() => {
    const scrollWrapper = scrollWrapperRef.current;
    const _sections = gsap.utils.toArray<HTMLElement>('.panel');
    let isAnimating = false; // Drapeau pour éviter les animations multiples

    if (!scrollWrapper || _sections.length === 0) return;

    const sectionIndex = sections.findIndex(
      (section) => section.id === pathname.substring(1)
    );

    const panelWidth = window.innerWidth;

    // Fonction pour animer le défilement vers une section spécifique
    const scrollToSection = (index: number) => {
      console.log('index :>> ', index);
      if (index < 0 || index >= _sections.length || isAnimating) return; // Vérifie les limites et l'état d'animation
      isAnimating = true;
      const targetX = -index * panelWidth; // Calcule la position cible (négative car on déplace vers le haut)

      if (lastX !== targetX || (+lastX === 0 && targetX === +0)) {
        gsap.fromTo(
          scrollWrapper,
          { x: lastX },
          {
            x: targetX,
            duration: 0.5,
            ease: 'power2.inOut',
            onComplete: () => {
              isAnimating = false; // Réinitialise le drapeau
              setLastX(targetX);
            },
          }
        );
      }
    };

    const navigateToSection = (index: number) => {
      const selectedSection = sections[index];

      if (selectedSection && !isAnimating) {
        isAnimating = true;
        router.push('/' + selectedSection.id);
      }
    };

    // Gestionnaire d'événement pour la molette
    const handleWheel = (e: WheelEvent) => {
      if (sectionIndex === -1) {
        return;
      }
      const delta = e.deltaY; // Direction du défilement

      if (delta > 0 && sectionIndex < _sections.length - 1) {
        // Défilement vers le bas
        navigateToSection(sectionIndex + 1);
      } else if (delta < 0 && sectionIndex > 0) {
        // Défilement vers le haut
        navigateToSection(sectionIndex - 1);
      }
    };

    window.addEventListener('wheel', handleWheel); // Ajoute l'écouteur d'événement

    if (sectionIndex !== -1) {
      scrollToSection(sectionIndex);
    }
    return () => {
      window.removeEventListener('wheel', handleWheel);
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    };
  }, []);

  return (
    <div ref={containerRef} className='h-screen w-screen'>
      <div ref={scrollWrapperRef} className='flex h-full relative'>
        {sections.map((section) => (
          <section
            key={section.id}
            className='panel w-screen h-full flex-shrink-0 relative'
            data-color={section.color}
          >
            <BackgroundLayer imgBg={section.bg} alt={section.title} />
          </section>
        ))}
      </div>
    </div>
  );
}
