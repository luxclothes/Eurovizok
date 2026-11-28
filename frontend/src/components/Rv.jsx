// Блок, який плавно з'являється, коли його прокрутили в зону видимості.
import { useEffect, useRef, useState } from 'react';
import { reduced } from '../lib/util.js';

export const RV = !reduced() && typeof IntersectionObserver !== 'undefined';

export function Rv({ as: Tag = 'div', className = '', delay, style, children, ...rest }) {
  const ref = useRef(null);
  const [st, setSt] = useState(RV ? 'hidden' : 'done');

  useEffect(() => {
    if (st !== 'hidden' || !ref.current) return undefined;
    const io = new IntersectionObserver((es) => {
      if (es[0].isIntersecting) { io.disconnect(); setSt('in'); }
    }, { rootMargin: '0px 0px -6% 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [st]);

  useEffect(() => {
    if (st !== 'in') return undefined;
    const t = setTimeout(() => setSt('done'), 1400); // після появи прибираємо клас, щоб не заважав ефектам при наведенні
    return () => clearTimeout(t);
  }, [st]);

  const cls = [className, st === 'hidden' ? 'rv' : st === 'in' ? 'rv in' : ''].filter(Boolean).join(' ');
  const sty = delay == null ? style : { ...style, '--d': delay + 'ms' };
  return <Tag ref={ref} className={cls || undefined} style={sty} {...rest}>{children}</Tag>;
}
