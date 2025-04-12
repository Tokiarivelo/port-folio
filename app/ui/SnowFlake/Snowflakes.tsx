'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

const SNOWFLAKE_NUMBER = 150;

const Snowflakes = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snowflakes = useRef<
    { x: number; y: number; radius: number; speed: number }[]
  >([]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      snowflakes.current = [];
      // Crée 150 flocons avec des positions, tailles et vitesses aléatoires
      for (let i = 0; i < SNOWFLAKE_NUMBER; i++) {
        snowflakes.current.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          radius: Math.random() * 2 + 0.5,
          speed: Math.random() * 1 + 0.5,
        });
      }
    };

    resizeCanvas();

    // Animation des flocons de neige pilotée par gsap.ticker
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      snowflakes.current.forEach((flake) => {
        flake.y += flake.speed;
        if (flake.y > canvas.height) {
          flake.y = 0;
          flake.x = Math.random() * canvas.width;
        }
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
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

export { Snowflakes };
