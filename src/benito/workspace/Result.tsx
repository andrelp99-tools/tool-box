// BenitoTools: riga del file salvato, uguale per foto, video e audio.
import React from 'react';
import { formatBytes } from '../history';
import { canShareFiles, downloadFile, shareFiles } from '../share';
import { fmt, useWt } from './strings';

export function Result({
  file,
  files = [file],
  children
}: {
  file: File;
  /** i singoli file, quando "file" è uno zip */
  files?: File[];
  children?: React.ReactNode;
}) {
  const w = useWt().pdf;
  const list = canShareFiles(files) ? files : [file];
  return (
    <div role="status">
      <p className="msg">
        {fmt(w.saved, { name: file.name, size: formatBytes(file.size) })}
      </p>
      <div className="row">
        {canShareFiles(list) && (
          <button type="button" className="pl" onClick={() => shareFiles(list)}>
            {w.share}
          </button>
        )}
        <button
          type="button"
          className="pl"
          onClick={() => downloadFile(file, file.name)}
        >
          {w.again}
        </button>
        {children}
      </div>
    </div>
  );
}
