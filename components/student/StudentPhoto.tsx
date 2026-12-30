import React, { useEffect, useState } from 'react';

const initial = (name: string) => (name || '').replace(/^(นางสาว|นาย|นาง|น\.ส\.)\s*/, '').trim().replace(/^[เแโใไ]/, '').charAt(0) || '?';

/** Profile photo, or the first letter of the name. Google Drive photos have three addresses; try the next when one fails. */
const StudentPhoto: React.FC<{ src?: string; name: string; className?: string }> = ({ src, name, className = '' }) => {
  const [url, setUrl] = useState(src || '');
  useEffect(() => { setUrl(src || ''); }, [src]);
  const next = () => {
    const m = /id=([\w-]+)|\/d\/([\w-]+)/.exec(src || '');
    const id = m ? m[1] || m[2] : '';
    if (id && url.includes('lh3.googleusercontent.com')) setUrl(`https://drive.google.com/thumbnail?id=${id}&sz=w400`);
    else if (id && url.includes('thumbnail')) setUrl(`https://drive.google.com/uc?export=view&id=${id}`);
    else setUrl('');
  };
  return (
    <span className={`shrink-0 overflow-hidden flex items-center justify-center bg-[#D4AF37] text-[#2a0114] font-semibold ${className}`}>
      {url ? <img src={url} alt="" onError={next} referrerPolicy="no-referrer" className="w-full h-full object-cover" /> : <span aria-hidden="true">{initial(name)}</span>}
    </span>
  );
};

export default StudentPhoto;
