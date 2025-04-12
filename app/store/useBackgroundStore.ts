import { create } from 'zustand';

type BackgroundStore = {
  prevColor: string | null;
  currentColor: string | null;
  setPrevColor: (x: string | null) => void;
  setCurrentColor: (x: string | null) => void;
};

export const useBackgroundStore = create<BackgroundStore>((set) => ({
  prevColor: null, // Position X par défaut
  currentColor: null,
  setPrevColor: (x) => set({ prevColor: x }),
  setCurrentColor: (x) => set({ currentColor: x }),
}));
