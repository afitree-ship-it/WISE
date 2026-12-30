
export const parseDateResilient = (dateStr?: string) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
};

export const formatDateBE = (dateStr?: string) => {
  if (!dateStr || dateStr === '-') return '-';
  const d = parseDateResilient(dateStr);
  if (!d) return dateStr;
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
};

/** The Thai academic year (B.E.) of a date. January to April still belong to the year that began the June before. */
export const academicYearBE = (d: Date = new Date()): string => String(d.getFullYear() + 543 - (d.getMonth() < 4 ? 1 : 0));
