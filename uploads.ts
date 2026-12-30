import type React from 'react';
import { SHEET_API_URL } from './config';
import { getAdminKey, cachedProbe, post, request } from './studentApi';

/** Largest PDF the Apps Script backend accepts in one request (base64 adds ~33%). */
export const MAX_PDF_MB = 20;

/** Read-only check, so an older Apps Script deployment never receives an unknown POST type. */
export const backendCanUpload = cachedProbe('upload', () =>
  request(`${SHEET_API_URL}${SHEET_API_URL.includes('?') ? '&' : '?'}type=upload&_=${Date.now()}`)
    .then(j => !!(j && j.upload === true))
    .catch(() => false));

const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result as string);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

/** Saves a PDF to the project's Google Drive folder and returns its public view link. */
export const uploadPdf = async (file: File, opts: { title?: string; folder?: string } = {}): Promise<string> => {
  if (!(await backendCanUpload())) throw new Error('NO_BACKEND');
  const data = await readAsDataUrl(file);
  // Saved under the document's title, in a sub-folder per category
  const fileName = opts.title?.trim() ? `${opts.title.trim()}.pdf` : file.name;
  // Large files on a slow connection need more time than other calls
  const json = await post<any>({ type: 'upload', fileName, folder: opts.folder || '', data, adminKey: getAdminKey() }, 240000);
  if (json?.status === 'unauthorized') throw new Error('UNAUTHORIZED');
  if (!json || json.status !== 'success' || !json.url) throw new Error(json?.message || 'UPLOAD_FAILED');
  return json.url as string;
};

export const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

/** "WBG_01-application_form.pdf" -> "WBG 01 application form" */
export const titleFromFileName = (name: string) =>
  name.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();

/** True when a drag event carries files (not text or a link). */
export const dragHasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer?.types || []).includes('Files');
