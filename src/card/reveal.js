// Hiệu ứng hiện dần khi cuộn: phần tử có data-a="up|left|right|zoom|write|stamp|curtain" được thêm class "in"
// khi cuộn tới (--d là độ trễ). Gọi lại sau mỗi lần dựng để bắt các phần tử mới.
import { useEffect, useRef } from 'react';

export function useReveal(rootRef, scrollerRef) {
  const io = useRef(null);
  const targets = useRef(new Map());
  const seen = useRef(new WeakSet());
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (!io.current) {
      io.current = new IntersectionObserver((list) => {
        for (const en of list) {
          if (!en.isIntersecting) continue;
          io.current.unobserve(en.target);
          targets.current.get(en.target)?.forEach((el) => el.classList.add('in'));
          targets.current.delete(en.target);
        }
      }, { root: scrollerRef.current, rootMargin: '0px 0px -6% 0px', threshold: 0.12 });
    }
    root.querySelectorAll('[data-a]:not(.in)').forEach((el) => {
      if (seen.current.has(el)) return;
      seen.current.add(el);
      // Chữ "viết tay" bị clip-path che hết nên IntersectionObserver coi là không thấy → theo dõi phần tử cha
      const t = el.dataset.a === 'write' ? el.parentElement : el;
      if (!targets.current.has(t)) targets.current.set(t, []);
      targets.current.get(t).push(el);
      io.current.observe(t);
    });
  });
  useEffect(() => () => io.current?.disconnect(), []);
}
