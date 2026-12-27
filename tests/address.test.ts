import { describe, expect, it } from 'vitest';
import { ABOUT, isAt, listQuery, SEARCH } from '../src/app/address.ts';

describe('isAt', () => {
  it('matches what the router matches: any case, and slashes at the end', () => {
    for (const path of ['/about', '/about/', '/about//', '/ABOUT', '/About/']) expect(isAt(path, ABOUT), path).toBe(true);
  });

  it('matches no other page', () => {
    for (const path of ['/', '', '/about/more', '/label/about', '/aboutx', SEARCH]) expect(isAt(path, ABOUT), path).toBe(false);
  });
});

describe('listQuery', () => {
  it('leaves out the open note and keeps the rest, so opening a note does not change the list', () => {
    expect(listQuery('')).toBe('');
    expect(listQuery('?note=note-3')).toBe('');
    expect(listQuery('?q=milk&note=note-3&type=lists')).toBe('q=milk&type=lists');
  });
});
