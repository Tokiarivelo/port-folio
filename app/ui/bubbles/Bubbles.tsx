'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

const BUBBKES_COUNT = 50;

const Bubbles = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bubbles = useRef<any[]>([]);
  const particles = useRef<any[]>([]);
  const mouse = useRef({ x: -9999, y: -9999 });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let width = window.innerWidth;
    let height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;

    // Mise à jour des dimensions en cas de redimensionnement
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    };

    // Création des bulles flottantes
    const createBubbles = (count: number) => {
      bubbles.current = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: height + Math.random() * height,
        r: 5 + Math.random() * 15,
        baseAlpha: 0.15 + Math.random() * 0.2, // opacité de base
        currentAlpha: 0,
        speed: 0.5 + Math.random(),
        drift: (Math.random() - 0.5) * 0.5,
      }));

      // On initialise l'opacité courante avec la base
      bubbles.current.forEach((b) => (b.currentAlpha = b.baseAlpha));
    };

    // Création d'une explosion de particules
    const createExplosion = (x: number, y: number) => {
      const count = 10 + Math.floor(Math.random() * 10);
      for (let i = 0; i < count; i++) {
        particles.current.push({
          x,
          y,
          radius: 4 + Math.random() * 4,
          dx: (Math.random() - 0.5) * 6,
          dy: (Math.random() - 0.5) * 6,
          alpha: 1,
          // On stocke les composantes de couleur
          h: Math.floor(Math.random() * 360),
          s: 100,
          l: 80,
        });
      }
    };

    // Fonction de dessin
    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      // Dessine les bulles
      bubbles.current.forEach((b) => {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${b.currentAlpha})`;
        ctx.fill();
      });

      // Dessine les particules d'explosion
      particles.current.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.h}, ${p.s}%, ${p.l}%, ${p.alpha})`;
        ctx.fill();
      });
    };

    // Animation (appelée par gsap.ticker)
    const animate = () => {
      // Mise à jour des bulles
      bubbles.current.forEach((b) => {
        b.y -= b.speed;
        b.x += b.drift;
        if (b.y + b.r < 0) {
          b.y = height + b.r;
          b.x = Math.random() * width;
        }

        // Calculer la distance avec la souris pour l'effet de survol
        const dist = Math.hypot(b.x - mouse.current.x, b.y - mouse.current.y);
        const isHovered = dist < b.r + 10;
        const targetAlpha = isHovered ? 0.8 : b.baseAlpha;
        // Une interpolation douce entre l'opacité actuelle et l'opacité cible
        b.currentAlpha += (targetAlpha - b.currentAlpha) * 0.08;
      });

      // Mise à jour des particules d'explosion
      particles.current = particles.current.filter((p) => p.alpha > 0.05);
      particles.current.forEach((p) => {
        p.x += p.dx;
        p.y += p.dy;
        p.alpha -= 0.02;
      });

      draw();
    };

    // Gestion des événements de la souris
    const onMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.current.x = e.clientX - rect.left;
      mouse.current.y = e.clientY - rect.top;
    };

    const onMouseLeave = () => {
      mouse.current.x = -9999;
      mouse.current.y = -9999;
    };

    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Si une bulle est proche du clic, on déclenche l'explosion sur celle-ci, sinon, on crée une explosion aux coordonnées du clic.
      const hit = bubbles.current.find(
        (b) => Math.hypot(mouseX - b.x, mouseY - b.y) < b.r + 5
      );

      if (hit) {
        createExplosion(hit.x, hit.y);
      } else {
        createExplosion(mouseX, mouseY);
      }
    };

    // Ajout de l'animation dans gsap.ticker, appelé une seule fois
    gsap.ticker.add(animate);

    window.addEventListener('resize', resize);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseleave', onMouseLeave);
    canvas.addEventListener('click', onClick);

    createBubbles(BUBBKES_COUNT);

    return () => {
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mouseleave', onMouseLeave);
      canvas.removeEventListener('click', onClick);
      gsap.ticker.remove(animate);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className='fixed bg-transparent pointer-events-auto inset-0 z-[-1]'
    />
  );
};

export { Bubbles };
