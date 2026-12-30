import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Eye, FileText, Image as ImageIcon, RefreshCw, Trash2, X } from 'lucide-react';
import { RequestFile, netText } from '../studentApi';

export const fileSize = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

interface Open { file: RequestFile; url: string }
interface Props {
  files: RequestFile[]; th?: boolean; busy?: boolean;
  /** Fetches one file through the server. The files are private, so there is no link to them. */
  load: (id: string) => Promise<any>;
  onRemove?: (id: string) => void;
}

/** Files sent with a request: view, save, and (while writing the form) take off again. */
const Attachments: React.FC<Props> = ({ files, th = true, busy, load, onRemove }) => {
  const [loading, setLoading] = useState('');
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<Open | null>(null);
  useEffect(() => () => { if (open) URL.revokeObjectURL(open.url); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(null); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  const view = async (file: RequestFile) => {
    if (loading) return;
    setLoading(file.id); setErr('');
    try {
      const r = await load(file.id);
      if (!r) return;
      if (r.status !== 'success' || !r.data) { setErr(th ? 'เปิดไฟล์ไม่ได้ ไฟล์อาจถูกลบไปแล้ว' : 'This file cannot be opened. It may have been removed.'); return; }
      const bytes = Uint8Array.from(atob(r.data), c => c.charCodeAt(0));
      setOpen({ file, url: URL.createObjectURL(new Blob([bytes], { type: file.mime })) });
    } catch (e) { setErr(netText(e, th)); } finally { setLoading(''); }
  };

  const link = 'min-h-[48px] px-5 rounded-full inline-flex items-center justify-center gap-2 text-[15px]';
  return (
    <>
      <ul className="space-y-2">
        {files.map(f => (
          <li key={f.id} className="flex items-center gap-1 rounded-2xl border border-[#efe4d2] dark:border-white/10 bg-white/70 dark:bg-white/[0.03]">
            <button type="button" onClick={() => view(f)} disabled={!!loading} className="min-w-0 flex-1 min-h-[54px] flex items-center gap-3 ps-3 pe-1 py-2 text-start">
              <span className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center bg-[#630330]/[0.07] dark:bg-white/[0.07] text-[#630330] dark:text-[#e8cf7a]">
                {loading === f.id ? <RefreshCw size={17} className="animate-spin" /> : f.mime === 'application/pdf' ? <FileText size={18} /> : <ImageIcon size={18} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] leading-snug text-[#2a0a17] dark:text-slate-100 [overflow-wrap:anywhere]">{f.name}</span>
                <span className="block text-[12.5px] text-[#7a6270] dark:text-slate-400">{fileSize(f.size)}</span>
              </span>
              {!onRemove && <span className="w-11 h-11 shrink-0 flex items-center justify-center text-[#630330] dark:text-[#e8cf7a]"><Eye size={19} /></span>}
            </button>
            {onRemove && <button type="button" disabled={busy} onClick={() => onRemove(f.id)} aria-label={`${th ? 'เอาออก' : 'Remove'} ${f.name}`} className="w-11 h-11 me-1 shrink-0 rounded-xl flex items-center justify-center text-[#94808a] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"><Trash2 size={18} /></button>}
          </li>
        ))}
      </ul>
      {err && <p role="alert" className="mt-2 text-[13.5px] text-rose-700 dark:text-rose-300">{err}</p>}

      {open && createPortal(
        <div role="dialog" aria-modal="true" aria-label={open.file.name} className="wp fixed inset-0 z-[400] flex flex-col bg-[#12000a]/95 text-white">
          <div className="flex items-center gap-2 px-3 pt-[max(8px,env(safe-area-inset-top))] pb-2">
            <p className="min-w-0 flex-1 px-1 text-[15px] leading-snug [overflow-wrap:anywhere] line-clamp-2">{open.file.name}</p>
            <a href={open.url} download={open.file.name} aria-label={th ? 'บันทึกไฟล์ลงเครื่อง' : 'Save the file'} className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center hover:bg-white/10"><Download size={21} /></a>
            <button type="button" autoFocus onClick={() => setOpen(null)} aria-label={th ? 'ปิด' : 'Close'} className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center hover:bg-white/10"><X size={24} /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto flex items-center justify-center p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            {open.file.mime !== 'application/pdf' ? <img src={open.url} alt={open.file.name} className="max-w-full max-h-full object-contain rounded-lg" />
              : window.matchMedia('(pointer: coarse)').matches || !(navigator as any).pdfViewerEnabled ? (
                // Phones cannot show a PDF inside a page, so it opens in their own viewer
                <div className="text-center">
                  <FileText size={52} className="mx-auto text-[#e8cf7a]" />
                  <p className="mt-3 text-[15px] text-white/80">{th ? 'ไฟล์ PDF พร้อมเปิดแล้ว' : 'The PDF is ready'}</p>
                  <a href={open.url} target="_blank" rel="noopener" className={`${link} mt-5 bg-[#D4AF37] text-[#2a0114] font-medium`}><Eye size={18} />{th ? 'เปิด PDF' : 'Open the PDF'}</a>
                </div>
              ) : <iframe src={open.url} title={open.file.name} className="w-full h-full rounded-lg bg-white" />}
          </div>
        </div>, document.body)}
    </>
  );
};

export default Attachments;
