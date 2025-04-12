'use client';
import React, { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';

import Image from 'next/image';
import { useBackgroundStore } from '@/app/store/useBackgroundStore';

interface IBackgroundLayerProps {
  imgBg?: string;
  bgColor?: string;
  alt?: string;
}

export default function BackgroundLayer({
  imgBg,
  alt,
  bgColor,
}: IBackgroundLayerProps) {
  const backgroundRef = useRef<HTMLDivElement>(null);

  const { prevColor, currentColor, setPrevColor, setCurrentColor } =
    useBackgroundStore();

  useEffect(() => {
    if (bgColor && bgColor !== currentColor) {
      setPrevColor(currentColor); // sauvegarde la couleur précédente
      setCurrentColor(bgColor); // nouvelle couleur appliquée
    }
  }, [bgColor]);

  useGSAP(() => {
    if (!backgroundRef.current) return;

    // Animation GSAP sur le backgroundRef
    gsap.fromTo(
      backgroundRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 1, ease: 'power2.inOut' }
    );
  }, [currentColor]); // à chaque changement de currentColor (donc route)

  return (
    <div className='absolute inset-0 w-full h-full'>
      {/* Layer pour l’ancienne couleur, qui se fade-out */}
      {prevColor && (
        <div
          className='absolute inset-0'
          style={{
            backgroundColor: prevColor,
            zIndex: 0,
            transition: 'opacity 1s ease-in-out',
            opacity: 1,
          }}
        />
      )}

      {/* Layer pour la nouvelle couleur, qui se fade-in via GSAP */}
      <div
        ref={backgroundRef}
        className='absolute inset-0 background'
        style={{
          backgroundColor: currentColor ?? 'transparent',
          zIndex: 1,
        }}
      >
        {imgBg && alt && (
          <div className='absolute top-0 left-0 w-full h-full'>
            <Image
              src={imgBg}
              alt={alt}
              fill
              className='opacity-80 object-cover'
            />
          </div>
        )}
      </div>
    </div>
  );
}
