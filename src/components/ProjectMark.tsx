import { Project } from '../types';
import { Badge } from './ui';
import { Icon } from './Icon';

/** Marca unui proiect: logo/poză încărcată sau iconița standard pe fundal colorat */
export function ProjectMark({ p, size = 40 }: { p: Pick<Project, 'image' | 'icon' | 'color' | 'name'>; size?: number }) {
  if (p.image)
    return (
      <span className="pmark" style={{ width: size, height: size, borderRadius: size * 0.3, ['--hc' as string]: p.color }}>
        <img src={p.image} alt={p.name} />
      </span>
    );
  return (
    <Badge color={p.color} size={size}>
      <Icon name={p.icon || 'folder'} size={Math.round(size * 0.48)} />
    </Badge>
  );
}

/** Redimensionează o imagine la un pătrat mic (cover) și o întoarce ca data URL compact */
export function imageToDataUrl(file: File, px = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = px;
      c.height = px;
      const ctx = c.getContext('2d')!;
      const s = Math.min(img.width, img.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, px, px);
      URL.revokeObjectURL(url);
      const webp = c.toDataURL('image/webp', 0.86);
      resolve(webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Imagine invalidă'));
    };
    img.src = url;
  });
}
