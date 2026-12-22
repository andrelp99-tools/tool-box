// BenitoTools: collegamenti agli strumenti che lavorano a parte; il file aperto li segue.
import React from 'react';
import { Link } from 'react-router-dom';
import { setPendingFiles } from '../sharedFiles';
import { Kind } from './kinds';
import { useWt } from './strings';

export function More({
  kind,
  links,
  getFiles
}: {
  kind: Kind;
  links: Record<string, string>;
  getFiles: () => File[];
}) {
  const wt = useWt();
  return (
    <>
      <h2 className="more">{wt.more}</h2>
      <div className="seg">
        {Object.entries(links).map(([path, name]) => (
          <Link
            key={path}
            className="pl"
            to={`/${path}`}
            onClick={() => setPendingFiles(getFiles())}
          >
            {name}
          </Link>
        ))}
        <Link className="pl" to={`/tipo/${kind}`}>
          {wt.allTools}
        </Link>
      </div>
    </>
  );
}
