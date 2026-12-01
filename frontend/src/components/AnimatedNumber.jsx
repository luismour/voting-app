import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

// Contagem animada; sem animação quando o usuário prefere movimento reduzido.
export default function AnimatedNumber({ value, className }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const current = useRef(value);

  useEffect(() => {
    if (reduce) {
      current.current = value;
      setShown(value);
      return undefined;
    }
    const controls = animate(current.current, value, {
      duration: 0.6,
      ease: 'easeOut',
      onUpdate: (v) => {
        current.current = v;
        setShown(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [value, reduce]);

  return <span className={className}>{shown}</span>;
}
