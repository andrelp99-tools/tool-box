// BenitoTools: home per tipo di file.
import React, { useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { getBookmarkedToolPaths } from '@utils/bookmark';
import { filterTools, tools } from '../../tools';
import { validNamespaces } from '../../i18n';
import { getRecentToolPaths } from '../currentTool';
import { setPendingFiles } from '../sharedFiles';
import { Art } from './art';
import { Frame } from './Frame';
import { Ic } from './icons';
import { kindLink, KINDS, kindsOfTool, MAIN_KINDS, toolLink } from './kinds';
import { useWt } from './strings';
import { useDropFiles } from './useDropFiles';

export const isPdf = (f: File) =>
  f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

export default function HomePage() {
  const wt = useWt();
  const { t } = useTranslation(validNamespaces);
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');

  const open = (files: File[]) => {
    if (!files.length) return;
    setPendingFiles(files);
    navigate(files.every(isPdf) ? '/pdf' : '/condividi');
  };
  const drop = useDropFiles(open);

  const found = useMemo(
    () => (q.trim() ? filterTools(tools, q, [], t).slice(0, 7) : []),
    [q, t]
  );
  const mine = useMemo(
    () =>
      [...new Set([...getBookmarkedToolPaths(), ...getRecentToolPaths()])]
        .map((p) => tools.find((x) => x.path === p))
        .filter((x): x is (typeof tools)[number] => !!x)
        .slice(0, 12),
    []
  );

  return (
    <Frame className="home">
      <Helmet title="BenitoTools" />
      <div className="in">
        <div className="lead">
          <h1>{wt.home.title}</h1>
          <form
            className="find"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              if (found[0]) navigate(toolLink(found[0]));
            }}
          >
            <Ic n="search" />
            <input
              className="txt"
              type="search"
              autoComplete="off"
              placeholder={wt.home.search}
              aria-label={wt.home.search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQ('')}
            />
            {q.trim() && (
              <div className="res">
                {found.length ? (
                  found.map((tool) => {
                    const kind = kindsOfTool(tool)[0];
                    return (
                      <Link
                        key={tool.path}
                        to={toolLink(tool)}
                        data-kind={kind}
                      >
                        <Icon icon={tool.icon} fontSize={22} />
                        {t(tool.name)}
                        <b>{wt.kinds[kind][0]}</b>
                      </Link>
                    );
                  })
                ) : (
                  <p>{wt.home.noResult}</p>
                )}
              </div>
            )}
          </form>
        </div>
        <div className="tiles">
          <button
            type="button"
            className={`drop ${drop.over ? 'over' : ''}`}
            onClick={() => input.current!.click()}
            {...drop.props}
          >
            <Ic n="upload" />
            {wt.home.open}
          </button>
          <input
            ref={input}
            hidden
            multiple
            type="file"
            onChange={(e) => open([...(e.target.files ?? [])])}
          />
          {KINDS.map((k) => (
            <Link
              key={k}
              to={kindLink(k)}
              data-kind={k}
              className={`t ${MAIN_KINDS.includes(k) ? 'big' : ''}`}
            >
              {MAIN_KINDS.includes(k) && <Art kind={k} />}
              <h2>{wt.kinds[k][0]}</h2>
              <p>{wt.kinds[k][1]}</p>
            </Link>
          ))}
        </div>
        {mine.length > 0 && (
          <>
            <h2 className="sec">{wt.home.yours}</h2>
            <div className="chips">
              {mine.map((tool) => (
                <Link key={tool.path} to={toolLink(tool)}>
                  <Icon icon={tool.icon} fontSize={20} />
                  {t(tool.name)}
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </Frame>
  );
}
