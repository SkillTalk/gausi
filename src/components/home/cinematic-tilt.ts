import type { PointerEvent } from 'react';

export function tiltCard(event: PointerEvent<HTMLElement>) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia('(pointer: coarse)').matches) return;
  const rect = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - 0.5;
  const y = (event.clientY - rect.top) / rect.height - 0.5;
  event.currentTarget.style.setProperty('--rx', `${(-y * 9).toFixed(2)}deg`);
  event.currentTarget.style.setProperty('--ry', `${(x * 11).toFixed(2)}deg`);
}

export function resetTiltCard(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.setProperty('--rx', '0deg');
  event.currentTarget.style.setProperty('--ry', '0deg');
}
