/** Frame arrangements. Keep in sync with backend/src/validation.ts (LAYOUTS). */
export type LayoutId = 'strip' | 'single' | 'grid2' | 'grid3';
export type Layout = { id: LayoutId; name: string; count: number; cols: number };

export const LAYOUTS: Layout[] = [
  { id: 'strip', name: 'Strip', count: 4, cols: 1 },
  { id: 'single', name: 'Single', count: 1, cols: 1 },
  { id: 'grid2', name: '2×2', count: 4, cols: 2 },
  { id: 'grid3', name: '3×3', count: 9, cols: 3 },
];

export const isLayoutId = (v: unknown): v is LayoutId => LAYOUTS.some((l) => l.id === v);
export const getLayout = (id: LayoutId) => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
