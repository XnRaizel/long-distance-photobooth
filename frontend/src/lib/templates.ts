/** Strip designs. Keep ids in sync with backend/src/validation.ts. */
export type TemplateId = 'classic' | 'noir' | 'film' | 'cream' | 'starry' | 'blush';
export type FooterStyle = 'bold' | 'serif' | 'mono' | 'script';
export type Decoration = 'film' | 'stars' | 'hearts' | null;

export type Template = {
  id: TemplateId;
  name: string;
  paper: string;
  ink: string;
  muted: string;
  padX: number;
  padTop: number;
  gap: number;
  footer: number;
  radius: number;
  footerStyle: FooterStyle;
  decoration: Decoration;
  frameStroke?: string;
};

export const TEMPLATES: Template[] = [
  { id: 'classic', name: 'Classic', paper: '#ffffff', ink: '#111111', muted: '#666666', padX: 40, padTop: 40, gap: 20, footer: 210, radius: 0, footerStyle: 'bold', decoration: null },
  { id: 'noir', name: 'Noir', paper: '#0d0d0d', ink: '#f4f1ea', muted: '#8f8f8f', padX: 40, padTop: 40, gap: 20, footer: 210, radius: 0, footerStyle: 'bold', decoration: null, frameStroke: 'rgba(244,241,234,0.85)' },
  { id: 'film', name: 'Film', paper: '#151413', ink: '#f0a83a', muted: '#b9802c', padX: 92, padTop: 56, gap: 34, footer: 190, radius: 4, footerStyle: 'mono', decoration: 'film' },
  { id: 'cream', name: 'Cream', paper: '#f3ead8', ink: '#3b2f24', muted: '#8a7660', padX: 50, padTop: 50, gap: 24, footer: 230, radius: 18, footerStyle: 'serif', decoration: null },
  { id: 'starry', name: 'Starry', paper: '#0f1836', ink: '#ffffff', muted: '#9fb0dd', padX: 56, padTop: 56, gap: 24, footer: 220, radius: 10, footerStyle: 'bold', decoration: 'stars' },
  { id: 'blush', name: 'Blush', paper: '#f6d3d7', ink: '#5b1f2c', muted: '#9a5563', padX: 50, padTop: 50, gap: 24, footer: 240, radius: 26, footerStyle: 'script', decoration: 'hearts' },
];

export const isTemplateId = (v: unknown): v is TemplateId => TEMPLATES.some((t) => t.id === v);
export const getTemplate = (id: TemplateId) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
