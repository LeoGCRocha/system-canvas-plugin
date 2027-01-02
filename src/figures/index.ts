import { drawData } from './data-model';
import { drawEstimates } from './estimates';
import { FigureError } from './figure';
import { drawSequence } from './sequence';

/** The code blocks the plugin draws itself. They need no connection, unlike `sdflow`. */
export const FIGURES: Record<string, (source: string) => string> = {
  'sdflow-estimates': drawEstimates,
  'sdflow-data': drawData,
  'sdflow-sequence': drawSequence,
};

export function showFigure(el: HTMLElement, draw: (source: string) => string, source: string) {
  try {
    const svg = new DOMParser().parseFromString(draw(source), 'image/svg+xml').documentElement;
    svg.classList.add('system-canvas-figure');
    el.appendChild(el.ownerDocument.importNode(svg, true));
  } catch (e) {
    if (!(e instanceof FigureError)) throw e;
    el.createDiv({ cls: 'system-canvas-message', text: e.message });
  }
}
