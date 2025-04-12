import { create } from 'zustand';

type ScrollStore = {
  lastX: number;
  isAnimating: boolean;
  setLastX: (x: number) => void;
  setIsAnimating: (x: boolean) => void;
};

export const useScrollStore = create<ScrollStore>((set) => ({
  lastX: 0, // Position X par défaut
  isAnimating: false,
  setLastX: (x) => set({ lastX: x }),
  setIsAnimating: (x) => set({ isAnimating: x }),
}));
