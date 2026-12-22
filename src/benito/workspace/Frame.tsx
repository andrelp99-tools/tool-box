// BenitoTools: cornice comune (colori chiaro/scuro) e barra in alto.
import React, { ReactNode } from 'react';
import { useTheme } from '@mui/material';
import { Link, useLocation } from 'react-router-dom';
import { Ic } from './icons';
import { Kind, kindLink, MAIN_KINDS } from './kinds';
import { useWt } from './strings';
import './workspace.css';

export function Frame({
  kind,
  className = '',
  children
}: {
  kind?: Kind;
  className?: string;
  children: ReactNode;
}) {
  const mode = useTheme().palette.mode;
  return (
    <div className={`bt ${className}`} data-mode={mode} data-kind={kind}>
      {children}
    </div>
  );
}

export function TopBar() {
  const wt = useWt();
  const { pathname } = useLocation();
  return (
    <Frame className="top">
      <Link to="/" className="logo" aria-label={wt.nav.home}>
        BenitoTools
      </Link>
      <nav aria-label={wt.nav.kinds}>
        {MAIN_KINDS.map((k) => (
          <Link
            key={k}
            to={kindLink(k)}
            data-kind={k}
            aria-current={pathname === kindLink(k) ? 'page' : undefined}
          >
            {wt.kinds[k][0]}
          </Link>
        ))}
      </nav>
      <Link to="/cronologia" className="ib" aria-label={wt.nav.history}>
        <Ic n="history" />
      </Link>
      <Link to="/impostazioni" className="ib" aria-label={wt.nav.settings}>
        <Ic n="settings" />
      </Link>
    </Frame>
  );
}
