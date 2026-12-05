import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackupFormatError, exportBackup, importBackup, markBackupDelivered, parseBackupText, validateBackup,
  type BackupFailure, type BackupFile,
} from '../../storage/backup';
import { lastBackupAt } from '../../storage/repo';
import { afterDelivery, deliverFile, downloadFile } from '../backupDelivery';
import { SavedQuestion, StatusMessage, type Message } from '../StatusMessage';
import { protectStorage, type AppData } from '../useAppData';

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

interface Pending {
  backup: BackupFile;
  raw: unknown;
}

function dateLongue(at: number | null): string {
  if (at === null) return 'jamais';
  return new Date(at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

interface Prepared {
  file: File;
  text: string;
}

async function prepare(): Promise<Prepared> {
  const now = new Date();
  const text = JSON.stringify(await exportBackup(now));
  return { file: new File([text], backupFileName(now), { type: 'application/json' }), text };
}

export function Backup({ data }: { data: AppData }) {
  const [last, setLast] = useState<number | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  /** Fichier téléchargé dont l'app attend la confirmation (« Le fichier est-il bien enregistré ? »). */
  const [asking, setAsking] = useState<string | null>(null);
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
    setAsking(null);
    try {
      await job();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // Fichier préparé à l'avance : `share()` doit partir dans le geste, sans lecture asynchrone entre l'appui et lui.
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const preparedRef = useRef<Prepared | null>(null);
  const refreshPrepared = useCallback(async () => {
    try {
      const p = await prepare();
      preparedRef.current = p;
      setPrepared(p);
    } catch {
      preparedRef.current = null;
      setPrepared(null);
    }
  }, []);
  useEffect(() => {
    void refreshPrepared();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshPrepared();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshPrepared]);

  /** Marque la date de sauvegarde (partage abouti, ou fichier confirmé) ; une erreur d'écriture devient un message. */
  const finish = async (text: string) => {
    try {
      await markBackupDelivered(new Date());
      await refreshLast();
      setMessage({ kind: 'ok', text });
    } catch {
      setMessage({
        kind: 'error',
        text: "Le fichier a bien été remis, mais la date de sauvegarde n'a pas pu être enregistrée : le rappel pourra réapparaître.",
      });
    }
  };

  const save = () =>
    run(async () => {
      setMessage(null);
      setPending(null);
      let p = preparedRef.current;
      if (!p) {
        // Repli : préparation tardive (le partage peut alors être refusé, le téléchargement prend le relais).
        try {
          p = await prepare();
        } catch {
          setMessage({ kind: 'error', text: "La sauvegarde n'a pas pu être préparée : les données du téléphone sont illisibles. Recharge la page et réessaie." });
          return;
        }
      }
      let result;
      try {
        result = await deliverFile(p.file);
      } catch {
        setMessage({ kind: 'error', text: "Le fichier n'a pas pu être remis. Essaie « Télécharger le fichier » ou « Copier le contenu »." });
        return;
      }
      const next = afterDelivery(result);
      if (next === 'rien') {
        setMessage({ kind: 'info', text: "Partage annulé : la sauvegarde n'a pas été enregistrée." });
      } else if (next === 'marquer') {
        await finish(`Sauvegarde remise : ${p.file.name}. Range-la où tu veux, par exemple dans iCloud Drive.`);
      } else {
        ask(
          p.file.name,
          result.fellBack
            ? `Le partage n'a pas fonctionné : le fichier ${p.file.name} a été téléchargé à la place.`
            : `Le fichier ${p.file.name} a été téléchargé.`,
        );
      }
    });

  /** Après un téléchargement : l'app ne sait pas si le fichier est enregistré, elle le demande. */
  const ask = (fileName: string, text: string) => {
    setMessage({ kind: 'info', text });
    setAsking(fileName);
  };

  const confirmSaved = (fileName: string) =>
    run(() => finish(`Sauvegarde enregistrée : ${fileName}. Range-la où tu veux, par exemple dans iCloud Drive.`));

  const notSaved = () => {
    setAsking(null);
    const copier = typeof navigator.clipboard?.writeText === 'function' ? ', ou « Copier le contenu » puis colle-le dans un fichier texte' : '';
    setMessage({
      kind: 'info',
      text: `La sauvegarde n’est pas marquée comme faite. Réessaie « Sauvegarder » ou « Télécharger le fichier »${copier}.`,
    });
  };

  const download = () =>
    run(async () => {
      setMessage(null);
      const p = preparedRef.current ?? (await prepare().catch(() => null));
      if (!p) {
        setMessage({ kind: 'error', text: "La sauvegarde n'a pas pu être préparée : les données du téléphone sont illisibles. Recharge la page et réessaie." });
        return;
      }
      try {
        downloadFile(p.file);
      } catch {
        setMessage({ kind: 'error', text: "Le téléchargement n'a pas pu démarrer. Essaie « Copier le contenu »." });
        return;
      }
      ask(p.file.name, `Le fichier ${p.file.name} a été téléchargé.`);
    });

  const copy = () =>
    run(async () => {
      setMessage(null);
      const p = preparedRef.current;
      if (!p) {
        setMessage({ kind: 'error', text: "La sauvegarde n'est pas prête. Recharge la page et réessaie." });
        return;
      }
      try {
        await navigator.clipboard.writeText(p.text);
      } catch {
        setMessage({ kind: 'error', text: "La copie a été refusée par le navigateur. Essaie « Télécharger le fichier »." });
        return;
      }
      // Le presse-papiers n'est pas un fichier rangé : la date de sauvegarde ne bouge pas, le rappel reste.
      setMessage({
        kind: 'info',
        text:
          'Contenu copié, mais la sauvegarde n’est pas encore faite : colle-le dans un fichier texte (par exemple « app-kanji.json » dans l’app Fichiers), sans rien modifier. Pour restaurer, choisis ce fichier avec « Restaurer ».',
      });
    });

  const onFile = (file: File) =>
    run(async () => {
      setMessage(null);
      setPending(null);
      if (file.size > MAX_BACKUP_BYTES) {
        setMessage({ kind: 'error', text: "Ce fichier est trop volumineux pour être une sauvegarde de l'app (plus de 20 Mo). Il n'a pas été lu." });
        return;
      }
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
      // Données restaurées sur ce téléphone : on demande qu'elles ne soient pas purgées.
      void protectStorage();
      await data.reload();
      await refreshLast();
      void refreshPrepared();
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
        <h2 className="sub">Si le partage ne marche pas</h2>
        <div className="stack">
          <button type="button" className="btn" disabled={busy || !prepared} onClick={() => void download()}>
            Télécharger le fichier
          </button>
          {typeof navigator.clipboard?.writeText === 'function' && (
            <button type="button" className="btn" disabled={busy || !prepared} onClick={() => void copy()}>
              Copier le contenu
            </button>
          )}
        </div>
        <input
          ref={input}
          className="file-hidden"
          type="file"
          accept=".json,application/json,.txt,text/plain"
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
        <StatusMessage message={message} />
        {asking && (
          <SavedQuestion fileName={asking} busy={busy} onYes={() => void confirmSaved(asking)} onNo={notSaved} />
        )}
      </section>
      <a className="btn" href="#">
        Retour
      </a>
    </main>
  );
}
