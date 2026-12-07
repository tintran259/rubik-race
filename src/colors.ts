import { colorOf } from '../shared/game.ts';

/** The 6 tile colours, in colour-index order. Names are used for screen readers. */
export const COLORS = [
  { hex: '#E5484D', name: 'Đỏ' },
  { hex: '#F76B15', name: 'Cam' },
  { hex: '#FFD60A', name: 'Vàng' },
  { hex: '#30A46C', name: 'Lục' },
  { hex: '#3E63DD', name: 'Lam' },
  { hex: '#F1F3F5', name: 'Trắng' },
] as const;

export const tileColor = (id: number) => COLORS[colorOf(id)];
