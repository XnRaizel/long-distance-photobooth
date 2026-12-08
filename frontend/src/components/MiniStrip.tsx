import { filterCss, type FilterId } from '../lib/filters';
import { getLayout, type LayoutId } from '../lib/layouts';
import { Star } from './Star';

/** Small preview of a strip/grid with one or both sides filled. */
export function MiniStrip({
  left,
  right,
  filter,
  layout = 'strip',
  active,
  className = '',
}: {
  left?: (string | undefined)[];
  right?: (string | undefined)[];
  filter: FilterId;
  layout?: LayoutId;
  active?: number;
  className?: string;
}) {
  const css = filterCss(filter);
  const { count, cols } = getLayout(layout);
  const cell = (src?: string) =>
    src ? (
      <img src={src} alt="" className="h-full w-full object-cover" style={{ filter: css }} />
    ) : (
      <div className="flex h-full w-full items-center justify-center bg-neutral-200 text-neutral-400">
        <Star className="h-2.5 w-2.5" />
      </div>
    );
  return (
    <div className={`grid gap-1.5 rounded-sm border-2 border-ink bg-white p-2 pop-shadow ${className}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`grid aspect-[3/2] grid-cols-2 transition ${i === active ? 'outline-2 outline-offset-2 outline-ink' : ''}`}>
          {cell(left?.[i])}
          {cell(right?.[i])}
        </div>
      ))}
    </div>
  );
}
