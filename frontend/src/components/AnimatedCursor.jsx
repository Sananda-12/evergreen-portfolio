
import { useEffect, useRef } from 'react';

function AnimatedCursor() {
  const cursorRef = useRef(null);
  const trailRefs = useRef([]);
  const mouse = useRef({ x: -100, y: -100 });
  const positions = useRef([]);
  const animationRef = useRef(null);
  const active = useRef(false);

  useEffect(() => {
    const isTouchDevice = window.matchMedia(
      '(pointer: coarse)'
    ).matches;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (isTouchDevice || prefersReducedMotion) return;

    const cursor = cursorRef.current;
    const trails = trailRefs.current;

    positions.current = trails.map(() => ({
      x: -100,
      y: -100,
    }));

    const animate = () => {
      if (!active.current) {
        animationRef.current = null;
        return;
      }

      const { x, y } = mouse.current;

      cursor.style.transform =
        `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;

      let previousX = x;
      let previousY = y;

      positions.current.forEach((position, index) => {
        const speed = 0.38 - index * 0.045;

        position.x += (previousX - position.x) * speed;
        position.y += (previousY - position.y) * speed;

        const dot = trails[index];

        if (dot) {
          dot.style.transform =
            `translate3d(${position.x}px, ${position.y}px, 0) translate(-50%, -50%)`;
        }

        previousX = position.x;
        previousY = position.y;
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    const handleMouseMove = (event) => {
      mouse.current = {
        x: event.clientX,
        y: event.clientY,
      };

      cursor.classList.remove('cursor-hidden');

      const isInteractive = event.target.closest(
        'a, button, input, textarea, select, [role="button"]'
      );

      cursor.classList.toggle(
        'cursor-hover',
        Boolean(isInteractive)
      );

      if (!active.current) {
        active.current = true;
        animationRef.current = requestAnimationFrame(animate);
      }
    };

    const handleMouseLeave = () => {
      active.current = false;
      cursor.classList.add('cursor-hidden');

      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };

    const handleMouseEnter = () => {
      cursor.classList.remove('cursor-hidden');
    };

    window.addEventListener('pointermove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('mouseenter', handleMouseEnter);

    return () => {
      active.current = false;

      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
      }

      window.removeEventListener('pointermove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      document.removeEventListener('mouseenter', handleMouseEnter);
    };
  }, []);

  return (
    <div className="custom-cursor-container" aria-hidden="true">
      {Array.from({ length: 6 }).map((_, index) => (
        <span
          key={index}
          ref={(element) => {
            trailRefs.current[index] = element;
          }}
          className={`cursor-trail cursor-trail-${index + 1}`}
        />
      ))}

      <span
        ref={cursorRef}
        className="custom-cursor cursor-hidden"
      />
    </div>
  );
}

export default AnimatedCursor;
