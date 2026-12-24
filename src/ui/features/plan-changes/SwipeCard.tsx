import { useRef, useState, type PointerEvent, type ReactNode } from 'react';

const SWIPE_DISTANCE = 64;
const FURTHEST_DRAG = 96;

interface SwipeCardProps {
  className: string;
  isSwipeable: boolean;
  nextLabel: string;
  previousLabel: string;
  onNext: () => void;
  onPrevious: () => void;
  children: ReactNode;
}

export const SwipeCard = ({
  className,
  isSwipeable,
  nextLabel,
  previousLabel,
  onNext,
  onPrevious,
  children,
}: SwipeCardProps) => {
  const startX = useRef<number>(undefined);
  const [dragged, setDragged] = useState(0);

  const distance = ({ clientX }: PointerEvent) =>
    clientX - (startX.current ?? clientX);

  const reset = () => {
    startX.current = undefined;
    setDragged(0);
  };

  const finish = (event: PointerEvent) => {
    const moved = distance(event);
    reset();
    if (moved <= -SWIPE_DISTANCE) onNext();
    if (moved >= SWIPE_DISTANCE) onPrevious();
  };

  const swipeHandlers = {
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType === 'touch' && event.isPrimary) {
        startX.current = event.clientX;
      }
    },
    onPointerMove: (event: PointerEvent) =>
      setDragged(
        Math.max(-FURTHEST_DRAG, Math.min(FURTHEST_DRAG, distance(event))),
      ),
    onPointerUp: finish,
    onPointerCancel: reset,
  };

  return (
    <div className="relative overflow-hidden rounded-lg">
      {dragged !== 0 && (
        <div
          aria-hidden
          className={`absolute inset-0 flex items-center px-4 text-sm font-medium ${
            dragged < 0 ? 'justify-end' : 'justify-start'
          } ${
            Math.abs(dragged) >= SWIPE_DISTANCE
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {dragged < 0 ? nextLabel : previousLabel}
        </div>
      )}
      <div
        className={`relative ${className} ${isSwipeable ? 'touch-pan-y' : ''} ${
          dragged === 0 ? 'transition-transform' : ''
        }`}
        style={
          dragged === 0 ? undefined : { transform: `translateX(${dragged}px)` }
        }
        {...(isSwipeable && swipeHandlers)}
      >
        {children}
      </div>
    </div>
  );
};
