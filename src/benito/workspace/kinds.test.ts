import { describe, expect, it } from 'vitest';
import { tools } from '../../tools';
import { toolLink, workspaceFor } from './kinds';

const f = (name: string, type = '') => new File(['x'], name, { type });

describe('schermata giusta per i file', () => {
  it.each([
    [[f('a.pdf', 'application/pdf')], '/pdf'],
    [[f('a.jpg', 'image/jpeg'), f('b.HEIC')], '/foto'],
    [[f('a.pdf', 'application/pdf'), f('b.png', 'image/png')], '/pdf'],
    [[f('a.mp4', 'video/mp4')], '/video'],
    [[f('a.mp4', 'video/mp4'), f('b.mp4', 'video/mp4')], undefined],
    [[f('a.mp3', 'audio/mpeg'), f('b.wav', 'audio/wav')], '/audio'],
    [[f('a.gif', 'image/gif')], undefined],
    [[f('a.docx')], undefined],
    [[f('senza')], undefined]
  ])('%#', (files, to) => expect(workspaceFor(files)).toBe(to));

  it('gli strumenti confluiti esistono davvero', () => {
    const moved = tools.filter((t) => toolLink(t) !== `/${t.path}`);
    expect(moved.length).toBeGreaterThan(35);
  });
});
