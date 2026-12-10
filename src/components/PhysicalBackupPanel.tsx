import { useId, useRef, useState, type ChangeEvent } from 'react';
import { Download, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { decodePhysicalBackup, encodePhysicalBackup, mergePhysicalBackup, PHYSICAL_BACKUP_LIMIT } from '../utils/physicalBackup';
import type { Tournament } from '../types/tournament';

type Props = {
  tournaments: Tournament[];
  onRestore: (incoming: Tournament[]) => void | Promise<void>;
  onClear: () => void | Promise<void>;
};

export function PhysicalBackupPanel({tournaments,onRestore,onClear}:Props) {
  const title = useId();
  const operation = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const [pending,setPending] = useState<Tournament[] | null>(null);
  const [confirmClear,setConfirmClear] = useState(false);
  const [busy,setBusy] = useState(false);
  const [feedback,setFeedback] = useState<{text:string;error?:boolean} | null>(null);
  const toAdd = pending ? mergePhysicalBackup(tournaments,pending).length-tournaments.length : 0;

  function download() {
    const blob = new Blob([encodePhysicalBackup(tournaments)], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'oyun-kulubu-fiziksel-turnuva-yedegi-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    setFeedback({text:'Yedek dosyası indirmeye hazırlandı.'});
  }

  async function selectFile(e:ChangeEvent<HTMLInputElement>) {
    const file=e.currentTarget.files?.[0];
    e.currentTarget.value='';
    if(!file||operation.current)return;
    setPending(null);
    setConfirmClear(false);
    setFeedback(null);
    operation.current=true;
    setBusy(true);
    try {
      if(file.size>PHYSICAL_BACKUP_LIMIT)throw new Error('Yedek dosyası 20 MB sınırını aşıyor.');
      setPending(decodePhysicalBackup(await file.text()));
    } catch(error) {
      setFeedback({text:error instanceof Error?error.message:'Yedek dosyası okunamadı.',error:true});
    } finally {
      operation.current=false;
      setBusy(false);
    }
  }

  async function apply(kind:'restore'|'clear') {
    if(operation.current||(kind==='restore'&&(!pending||toAdd===0))||(kind==='clear'&&!confirmClear))return;
    operation.current=true;
    setBusy(true);
    setFeedback(null);
    try {
      if(kind==='restore'&&pending){
        await onRestore(pending);
        setPending(null);
        setFeedback({text:toAdd+' turnuva geri yüklendi.'});
      } else {
        await onClear();
        setConfirmClear(false);
        setFeedback({text:'Bu tarayıcıdaki fiziksel turnuva arşivi silindi.'});
      }
    } catch {
      setFeedback({text:'Değişiklik kaydedilemedi. Tarayıcı depolamasını kontrol edip yeniden dene.',error:true});
    } finally {
      operation.current=false;
      setBusy(false);
    }
  }

  return <section aria-labelledby={title} className="physical-backup-panel grid gap-3 rounded-2xl border border-violet-200 bg-white p-3 sm:p-4 no-print">
    <div>
      <h2 id={title} className="text-sm font-bold text-slate-900">Fiziksel Turnuva Arşivi</h2>
      <p className="mt-1 text-xs text-slate-600">Bu tarayıcıdaki fiziksel turnuvalar, fikstürler ve maç sonuçları yedeğe dahildir. Çevrimiçi turnuvalar dahil değildir. Dosya öğrenci bilgileri içerir; güvenli bir yerde sakla.</p>
    </div>
    <input ref={input} type="file" accept=".json,application/json" aria-label="Yedek dosyası seç" onChange={selectFile} hidden/>
    <div className="physical-backup-actions grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      <button type="button" onClick={download} disabled={busy||tournaments.length===0} className="brand-action inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-center text-xs font-bold leading-tight disabled:opacity-50"><Download size={16} className="shrink-0" aria-hidden="true"/> Yedek Dosyasını İndir</button>
      <button type="button" onClick={()=>input.current?.click()} disabled={busy} className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-violet-200 px-3 py-2 text-center text-xs font-bold leading-tight text-violet-950 disabled:opacity-50"><Upload size={16} className="shrink-0" aria-hidden="true"/> Dosyadan Geri Yükle</button>
      <button type="button" onClick={()=>{setConfirmClear(true);setPending(null);setFeedback(null);}} disabled={busy||tournaments.length===0} className="col-span-2 inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-center text-xs font-bold leading-tight text-rose-800 disabled:opacity-50 sm:col-span-1"><Trash2 size={16} className="shrink-0" aria-hidden="true"/> Arşivi sil</button>
    </div>
    {pending&&<div className="physical-backup-confirm grid gap-2.5 rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm text-violet-950">
      <p><strong>{pending.length} turnuva bulundu.</strong> {toAdd>0?toAdd+' yeni kayıt eklenecek.':''} {pending.length-toAdd>0?'Mevcut '+(pending.length-toAdd)+' kayıt değiştirilmeyecek.':''}{pending.length===0?'Eklenecek kayıt yok.':''}</p>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={()=>setPending(null)} disabled={busy} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-violet-200 bg-white px-3 py-2 text-center text-xs font-bold leading-tight">Vazgeç</button>
        <button type="button" onClick={()=>void apply('restore')} disabled={busy||toAdd===0} className="brand-action inline-flex min-h-11 items-center justify-center rounded-lg px-3 py-2 text-center text-xs font-bold leading-tight disabled:opacity-50">Yeni kayıtları ekle</button>
      </div>
    </div>}
    {confirmClear&&<div className="physical-backup-confirm grid gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
      <p className="flex items-start gap-1.5"><ShieldAlert size={17} className="mt-0.5 shrink-0" aria-hidden="true"/><span>Bu tarayıcıdaki <strong>{tournaments.length} fiziksel turnuva</strong>, fikstür ve sonuçlarıyla silinecek. Çevrimiçi turnuvalar ve oyun geçmişi etkilenmez. Silmeden önce yedek indirebilirsin.</span></p>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={()=>setConfirmClear(false)} disabled={busy} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-rose-200 bg-white px-3 py-2 text-center text-xs font-bold leading-tight">Vazgeç</button>
        <button type="button" onClick={()=>void apply('clear')} disabled={busy} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-rose-800 px-3 py-2 text-center text-xs font-bold leading-tight text-white">Arşivi kalıcı sil</button>
      </div>
    </div>}
    {feedback&&<p role={feedback.error?'alert':'status'} className={feedback.error?'text-xs font-semibold text-rose-800':'text-xs font-semibold text-emerald-800'}>{feedback.text}</p>}
  </section>;
}
