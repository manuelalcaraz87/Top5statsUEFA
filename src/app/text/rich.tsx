import { Fragment, type ReactNode } from 'react';
import { t } from './text.mjs';

/** Like t, but placeholders can be page parts (a bold number, a link). The sentence stays whole. */
export function tRich(key: string, parts: Record<string, ReactNode>): ReactNode {
  const marked = Object.fromEntries(Object.keys(parts).map(name => [name, `{${name}}`]));
  return t(key, marked as Record<string, string>).split(/(\{\w+\})/).map((piece, i) => {
    const name = /^\{(\w+)\}$/.exec(piece)?.[1];
    return <Fragment key={i}>{name && name in parts ? parts[name] : piece}</Fragment>;
  });
}
