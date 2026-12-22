// BenitoTools: tutti gli strumenti di un tipo di file, in un'unica pagina.
import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams } from 'react-router-dom';
import { filterTools, getToolsByCategory, tools } from '../../tools';
import { DefinedTool } from '../../tools/defineTool';
import { validNamespaces } from '../../i18n';
import { useBt } from '../strings';
import { Frame } from './Frame';
import { Ic } from './icons';
import {
  Kind,
  kindLink,
  kindOfCategory,
  KINDS,
  kindsOfTool,
  toolLink
} from './kinds';
import { useWt } from './strings';

/** I vecchi indirizzi /categories/... portano alla pagina del tipo giusto. */
export function CategoryRedirect() {
  const { categoryName } = useParams();
  const kind = kindOfCategory(categoryName ?? '');
  return <Navigate replace to={kind ? kindLink(kind) : '/'} />;
}

export default function TypePage() {
  const kind = useParams().kind as Kind;
  const wt = useWt();
  const bt = useBt();
  const { t } = useTranslation(validNamespaces);
  const [q, setQ] = useState('');
  const mine = useMemo(
    () => tools.filter((x) => kindsOfTool(x).includes(kind)),
    [kind]
  );
  if (!KINDS.includes(kind) || kind === 'pdf')
    return <Navigate replace to={kind === 'pdf' ? '/pdf' : '/'} />;

  const shown = q.trim() ? filterTools(mine, q, [], t) : mine;
  // Testo e dati raccoglie formati diversi: sono tutti qui, solo con un titolo sopra ogni gruppo.
  const groups: [string, DefinedTool[]][] =
    kind === 'testo' && !q.trim()
      ? getToolsByCategory([], t)
          .filter((c) => kindOfCategory(c.type) === 'testo')
          .map((c) => [c.rawTitle, c.tools])
      : [['', shown]];

  return (
    <Frame kind={kind} className="home">
      <Helmet title={`${wt.kinds[kind][0]} - BenitoTools`} />
      <div className="band">
        <div>
          <h1>{wt.kinds[kind][0]}</h1>
          <div className="find" role="search">
            <Ic n="search" />
            <input
              className="txt"
              type="search"
              placeholder={bt.share.searchPlaceholder}
              aria-label={bt.share.searchPlaceholder}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
      </div>
      <div className="in">
        {!shown.length && <p>{wt.home.noResult}</p>}
        {groups.map(([title, list]) => (
          <React.Fragment key={title}>
            {title && <h2 className="sec">{title}</h2>}
            <div className="list">
              {list.map((tool) => (
                <Link key={tool.path} to={toolLink(tool)}>
                  <Icon icon={tool.icon} fontSize={28} />
                  <span>
                    <b>{t(tool.name)}</b>
                    <small>{t(tool.shortDescription)}</small>
                  </span>
                </Link>
              ))}
            </div>
          </React.Fragment>
        ))}
      </div>
    </Frame>
  );
}
