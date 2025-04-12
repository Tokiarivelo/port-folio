'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

type Neuron = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  explosion: number; // effet d'explosion : valeur additive au rayon
};

const NEURAL_NETWORK_COUNT = 100;
const EXPLOSION_THRESHOLD = 80; // rayon dans lequel l'explosion sur clic est appliquée
const HOVER_THRESHOLD = 100; // seuil de proximité pour l'effet de surbrillance
const LINE_CONNECTION_DISTANCE = 150; // distance max pour relier deux neurones

const NeuralNetwork = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const neurons = useRef<Neuron[]>([]);
  // Suivi de la position de la souris pour le hover
  const mouse = useRef({ x: -1000, y: -1000 });
  // Effet clic flash pour renforcer la luminosité temporairement sur les synapses
  const clickFlash = useRef<{ x: number; y: number; intensity: number }>({
    x: -1000,
    y: -1000,
    intensity: 0,
  });

  // Calcul de la distance d'un point P(px,py) à un segment AB
  const pointToSegmentDistance = (
    px: number,
    py: number,
    ax: number,
    ay: number,
    bx: number,
    by: number
  ) => {
    const l2 = (bx - ax) ** 2 + (by - ay) ** 2;
    if (l2 === 0) return Math.hypot(px - ax, py - ay);
    let t = ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l2;
    t = Math.max(0, Math.min(1, t));
    const projx = ax + t * (bx - ax);
    const projy = ay + t * (by - ay);
    return Math.hypot(px - projx, py - projy);
  };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      neurons.current = [];
      for (let i = 0; i < NEURAL_NETWORK_COUNT; i++) {
        neurons.current.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: Math.random() * 1 - 0.5,
          vy: Math.random() * 1 - 0.5,
          radius: Math.random() * 2 + 2,
          explosion: 0,
        });
      }
    };

    const animate = () => {
      // Fond du canvas
      ctx.fillStyle = '#d3928a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Mise à jour des positions (les neurones se déplacent naturellement, sans être repoussés par la souris)
      for (const n of neurons.current) {
        n.x += n.vx;
        n.y += n.vy;

        // Rebonds doux sur les bords
        if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
      }

      // Dessin des connexions (synapses)
      for (let i = 0; i < neurons.current.length; i++) {
        for (let j = i + 1; j < neurons.current.length; j++) {
          const a = neurons.current[i];
          const b = neurons.current[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < LINE_CONNECTION_DISTANCE) {
            // Alpha de base
            let alpha = 1 - distance / LINE_CONNECTION_DISTANCE;
            // Si un des neurones est proche de la souris, on augmente la luminosité
            const dMouseA = Math.hypot(
              a.x - mouse.current.x,
              a.y - mouse.current.y
            );
            const dMouseB = Math.hypot(
              b.x - mouse.current.x,
              b.y - mouse.current.y
            );
            if (dMouseA < HOVER_THRESHOLD || dMouseB < HOVER_THRESHOLD) {
              alpha += 0.3;
              alpha = Math.min(alpha, 1);
            }
            // Appliquer l'effet clic flash si la ligne est proche du point cliqué
            const flashThreshold = 50;
            const flashDistance = pointToSegmentDistance(
              clickFlash.current.x,
              clickFlash.current.y,
              a.x,
              a.y,
              b.x,
              b.y
            );
            if (
              flashDistance < flashThreshold &&
              clickFlash.current.intensity > 0
            ) {
              alpha += clickFlash.current.intensity * 0.5;
              alpha = Math.min(alpha, 1);
            }
            // Création du gradient pour les connexions
            const gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
            gradient.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
            gradient.addColorStop(1, `rgba(255, 255, 0, ${alpha * 0.6})`);
            ctx.strokeStyle = gradient;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Dessin des neurones
      for (const n of neurons.current) {
        // Si la souris est proche, on passe à un jaune pâle pour un effet de surbrillance
        const dMouse = Math.hypot(n.x - mouse.current.x, n.y - mouse.current.y);
        let fillStyle = '#fff';
        if (dMouse < HOVER_THRESHOLD) {
          fillStyle = '#ffffcc';
        }
        ctx.beginPath();
        // Le rayon inclut l'effet explosion
        ctx.arc(n.x, n.y, n.radius + n.explosion, 0, Math.PI * 2);
        ctx.fillStyle = fillStyle;
        ctx.fill();
      }

      // Diminution progressive de l'intensité de l'effet clic flash global
      if (clickFlash.current.intensity > 0) {
        clickFlash.current.intensity *= 0.97;
        if (clickFlash.current.intensity < 0.01) {
          clickFlash.current.intensity = 0;
        }
      }
    };

    const onClick = (e: MouseEvent) => {
      // Enregistrer la position du clic
      clickFlash.current.x = e.clientX;
      clickFlash.current.y = e.clientY;
      clickFlash.current.intensity = 1;

      // Pour chaque neurone proche du clic, déclencher une explosion lumineuse
      for (const n of neurons.current) {
        const distance = Math.hypot(n.x - e.clientX, n.y - e.clientY);
        if (distance < EXPLOSION_THRESHOLD) {
          // Animation de l'effet "bump" de l'explosion
          gsap.to(n, {
            explosion: 10, // augmentation temporaire du rayon
            duration: 0.3,
            yoyo: true,
            repeat: 1,
            ease: 'power2.out',
          });
          // Vous pouvez aussi activer une impulsion en débloquant un léger changement de vitesse :
          gsap.to(n, {
            vx: n.vx + ((n.x - e.clientX) / distance) * 2,
            vy: n.vy + ((n.y - e.clientY) / distance) * 2,
            duration: 0.3,
            ease: 'power2.out',
          });
        }
      }
    };

    resize();
    gsap.ticker.add(animate);

    // Écoute des événements
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', (e) => {
      mouse.current.x = e.clientX;
      mouse.current.y = e.clientY;
    });
    window.addEventListener('click', onClick);

    return () => {
      gsap.ticker.remove(animate);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', () => {});
      window.removeEventListener('click', () => {});
    };
  }, []);

  return <canvas ref={canvasRef} className='fixed inset-0 z-[-1]' />;
};

export { NeuralNetwork };
