import { ViewTransition } from 'react';
/** Переход между страницами: тумба поворачивается к следующей афише. */
export function PageTurn({ children }: { children: React.ReactNode }) {
  return <ViewTransition enter={{ turn: 'turn', 'turn-back': 'turn-back', default: 'none' }} exit={{ turn: 'turn', 'turn-back': 'turn-back', default: 'none' }} default="none"><div>{children}</div></ViewTransition>;
}
