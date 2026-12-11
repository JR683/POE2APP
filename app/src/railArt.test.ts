// RAILART1: the gold figure at the bottom of the side rail (approved look D1).
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from './styles.css?raw';
import Sidebar from './Sidebar';

const html = renderToStaticMarkup(createElement(Sidebar, { active: 'dashboard', onSelect: () => undefined }));

describe('RAILART1 side rail figure', () => {
  it('puts the decorative figure after the nav', () => {
    expect(html).toContain('<div class="rail-art" aria-hidden="true">');
    expect(html.indexOf('class="rail-art"')).toBeGreaterThan(html.indexOf('</nav>'));
  });
  it('uses the saved picture, with no alt text and no dragging', () => {
    expect(html).toContain('src="./art/rail-figure.png"');
    expect(html).toContain('alt=""');
    expect(html).toContain('draggable="false"');
  });
  it('keeps all nav sections', () => {
    expect(html.split('nav-item').length - 1).toBeGreaterThanOrEqual(11);
  });
  it('has the look D1 styles', () => {
    expect(css).toContain('.rail-art { margin-top: auto; position: sticky; bottom: 0;');
    expect(css).toContain('opacity: 0.8;');
    expect(css).toContain('clip-path: inset(0 21px 0 21px);');
    expect(css).toContain('mask-image: linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 22%, #000 100%);');
    expect(css).toContain('drop-shadow(0 0 14px rgba(241,196,107,0.38))');
  });
  it('hides the figure on short or narrow windows', () => {
    expect(css).toContain('@media (max-height: 899px), (max-width: 720px) { .rail-art { display: none; } }');
  });
});
