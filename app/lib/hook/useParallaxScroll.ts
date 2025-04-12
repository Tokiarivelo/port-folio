import { useEffect, useState, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export const useParallaxScroll = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [timeOfDay, setTimeOfDay] = useState<'day' | 'sunset' | 'night'>('day');

  useEffect(() => {
    // Enregistrer le plugin ScrollTrigger
    gsap.registerPlugin(ScrollTrigger);

    if (!containerRef.current) return;

    // Créer un ScrollTrigger qui va calculer la progression du scroll
    const scrollTrigger = ScrollTrigger.create({
      trigger: containerRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      pin: true,
      onUpdate: (self) => {
        setScrollProgress(self.progress);

        // Déterminer le moment de la journée en fonction du défilement
        if (self.progress < 0.33) {
          setTimeOfDay('day');
        } else if (self.progress < 0.66) {
          setTimeOfDay('sunset');
        } else {
          setTimeOfDay('night');
        }
      },
    });

    // Créer une timeline pour l'animation horizontale
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: containerRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
      },
    });

    // Animer les différentes couches à des vitesses différentes
    tl.to('.parallax-content', {
      x: '-200vw',
      ease: 'none',
    });

    return () => {
      // Nettoyer les animations lors du démontage du composant
      scrollTrigger.kill();
      tl.kill();
    };
  }, []);

  return { containerRef, scrollProgress, timeOfDay };
};
