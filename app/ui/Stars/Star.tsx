'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

const STAR_NUMBER = 100;

const Star = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Utilisation d'une ref pour stocker les étoiles afin de ne pas recréer le tableau à chaque rendu
  const stars = useRef<
    { x: number; y: number; radius: number; alpha: number; dx: number }[]
  >([]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      stars.current = [];
      // Génère 100 étoiles avec des propriétés aléatoires
      for (let i = 0; i < STAR_NUMBER; i++) {
        stars.current.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          radius: Math.random() * 2 + 0.5,
          alpha: Math.random(),
          dx: Math.random() * 0.02 + 0.01,
        });
      }
    };

    resizeCanvas();

    // Fonction d'animation de chaque frame, ajoutée au ticker de gsap
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      stars.current.forEach((star) => {
        star.alpha += star.dx;
        if (star.alpha > 1 || star.alpha < 0) star.dx = -star.dx;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${star.alpha})`;
        ctx.fill();
      });
    };

    gsap.ticker.add(animate);
    window.addEventListener('resize', resizeCanvas);

    return () => {
      gsap.ticker.remove(animate);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, []);

  return <canvas ref={canvasRef} className='fixed inset-0 z-[-1]' />;
};

export { Star };
