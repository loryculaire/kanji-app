import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackupFormatError, exportBackup, importBackup, markBackupDelivered, parseBackupText, validateBackup,
  type BackupFailure, type BackupFile,
} from '../../storage/backup';
import { lastBackupAt } from '../../storage/repo';
import type { AppData } from '../useAppData';

export const BACKUP_MESSAGES: Record<BackupFailure, string> = {
  'pas-une-sauvegarde': "Ce fichier n'est pas une sauvegarde de l'app. Choisis un fichier « app-kanji-….json » créé par « Sauvegarder ».",
  'version-trop-recente': "Cette sauvegarde vient d'une version plus récente de l'app (version de format plus récente). Mets l'app à jour, puis réessaie.",
  'fichier-abime': "Ce fichier de sauvegarde est abîmé ou incomplet : il n'a pas pu être lu. Tes données n'ont pas été modifiées.",
  'ecriture-impossible': "La restauration a échoué : le stockage du téléphone n'a pas pu être écrit. Tes données n'ont pas été modifiées. Vérifie la place disponible et que le stockage du navigateur est autorisé, puis réessaie.",
};

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n === 1 ? un : plusieurs}`;
const comptes = (b: BackupFile) => `${pluriel(b.selections.length, 'sélection', 'sélections')}, ${pluriel(b.states.length, 'carte', 'cartes')}`;

const deuxChiffres = (n: number) => String(n).padStart(2, '0');
/** `app-kanji-AAAA-MM-JJ.json`, date locale. */
export function backupFileName(now: Date): string {
  return `app-kanji-${now.getFullYear()}-${deuxChiffres(now.getMonth() + 1)}-${deuxChiffres(now.getDate())}.json`;
}

type Message = { kind: 'ok' | 'info' | 'error'; text: string } | null;
interface Pending {
  backup: BackupFile;
  raw: unknown;
}

function dateLongue(at: number | null): string {
  if (at === null) return 'jamais';
  return new Date(at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Remet le fichier : feuille de partage si elle accepte des fichiers, sinon téléchargement. */
async function deliver(file: File): Promise<void> {
  if (typeof navigator.canShare === 'function' && typeof navigator.share === 'function' && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title: file.name });
    return;
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function Backup({ data }: { data: AppData }) {
  const [last, setLast] = useState<number | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  const refreshLast = useCallback(async () => setLast(await lastBackupAt()), []);
  useEffect(() => {
    void refreshLast();
  }, [refreshLast]);

  const run = async (job: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await job();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      setMessage(null);
      setPending(null);
      const now = new Date();
      let file: File;
      try {
        const backup = await exportBackup(now);
        file = new File([JSON.stringify(backup)], backupFileName(now), { type: 'application/json' });
      } catch {
        setMessage({ kind: 'error', text: "La sauvegarde n'a pas pu être préparée : les données du téléphone sont illisibles. Recharge la page et réessaie." });
        return;
      }
      try {
        await deliver(file);
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') {
          setMessage({ kind: 'info', text: "Partage annulé : la sauvegarde n'a pas été enregistrée." });
        } else {
          setMessage({ kind: 'error', text: "Le fichier n'a pas pu être remis. Réessaie." });
        }
        return;
      }
      await markBackupDelivered(new Date());
      await refreshLast();
      setMessage({ kind: 'ok', text: `Sauvegarde remise : ${file.name}. Range-la où tu veux, par exemple dans iCloud Drive.` });
    });

  const onFile = (file: File) =>
    run(async () => {
      setMessage(null);
      setPending(null);
      try {
        const raw = parseBackupText(await file.text().catch(() => Promise.reject(new BackupFormatError('fichier-abime'))));
        setPending({ backup: validateBackup(raw), raw });
      } catch (e) {
        setMessage({ kind: 'error', text: e instanceof BackupFormatError ? BACKUP_MESSAGES[e.reason] : BACKUP_MESSAGES['fichier-abime'] });
      }
    });

  const restore = () =>
    run(async () => {
      if (!pending) return;
      const { backup, raw } = pending;
      try {
        await importBackup(raw);
      } catch (e) {
        setPending(null);
        setMessage({ kind: 'error', text: e instanceof BackupFormatError ? BACKUP_MESSAGES[e.reason] : BACKUP_MESSAGES['ecriture-impossible'] });
        return;
      }
      setPending(null);
      await data.reload();
      await refreshLast();
      setMessage({ kind: 'ok', text: `Sauvegarde restaurée : ${comptes(backup)}.` });
    });

  return (
    <main className="screen">
      <h1>Sauvegarde</h1>
      <section className="sec">
        <p>
          Tes données restent dans ce téléphone. « Sauvegarder » crée un fichier que tu peux ranger où tu veux,
          par exemple dans iCloud Drive avec l’app Fichiers.
        </p>
        <p className="note">Dernière sauvegarde : {dateLongue(last)}</p>
        <div className="stack">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>
            Sauvegarder
          </button>
          <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>
            Restaurer
          </button>
        </div>
        <input
          ref={input}
          className="file-hidden"
          type="file"
          accept=".json,application/json"
          aria-label="Fichier de sauvegarde à restaurer"
          tabIndex={-1}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            e.target.value = '';
            void onFile(f);
          }}
        />
        {pending && (
          <div className="confirm" data-testid="confirmation-restauration" role="group" aria-label="Confirmer la restauration">
            <p>
              Restaurer remplace toutes les données de l’app (sélections, historique des cartes, journal, réglages)
              par celles du fichier : {comptes(pending.backup)}. Les données actuelles seront perdues.
            </p>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void restore()}>
              Remplacer mes données
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => setPending(null)}>
              Annuler
            </button>
          </div>
        )}
        {message &&
          (message.kind === 'error' ? (
            <p role="alert" className="error">
              {message.text}
            </p>
          ) : (
            <p role="status" className={`status${message.kind === 'info' ? ' info' : ''}`}>
              {message.text}
            </p>
          ))}
      </section>
      <a className="btn" href="#">
        Retour
      </a>
    </main>
  );
}
