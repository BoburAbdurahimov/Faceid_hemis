import { format } from 'date-fns';
import { uz, ru } from 'date-fns/locale';

export function formatDate(date: Date | string | number, formatStr: string = 'dd.MM.yyyy', locale: string = 'uz') {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  
  const fnsLocale = locale === 'ru' ? ru : uz;
  return format(d, formatStr, { locale: fnsLocale });
}
