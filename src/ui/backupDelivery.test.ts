import { describe, expect, it, vi } from 'vitest';
import { deliverFile } from './backupDelivery';

const file = new File(['{}'], 'app-kanji-2026-03-02.json', { type: 'application/json' });

describe('deliverFile', () => {
  it('partage abouti', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const download = vi.fn();
    const r = await deliverFile(file, { canShare: () => true, share }, download);
    expect(r).toEqual({ outcome: 'shared', fellBack: false });
    expect(share).toHaveBeenCalledWith({ files: [file], title: file.name });
    expect(download).not.toHaveBeenCalled();
  });

  it('appelle share de façon synchrone (dans le geste)', () => {
    const share = vi.fn().mockResolvedValue(undefined);
    void deliverFile(file, { canShare: () => true, share }, vi.fn());
    expect(share).toHaveBeenCalledTimes(1);
  });

  it('AbortError : annulé, aucun téléchargement', async () => {
    const download = vi.fn();
    const share = vi.fn().mockRejectedValue(new DOMException('x', 'AbortError'));
    expect(await deliverFile(file, { canShare: () => true, share }, download)).toEqual({ outcome: 'cancelled', fellBack: false });
    expect(download).not.toHaveBeenCalled();
  });

  it('NotAllowedError : repli sur le téléchargement', async () => {
    const download = vi.fn();
    const share = vi.fn().mockRejectedValue(new DOMException('x', 'NotAllowedError'));
    expect(await deliverFile(file, { canShare: () => true, share }, download)).toEqual({ outcome: 'downloaded', fellBack: true });
    expect(download).toHaveBeenCalledWith(file);
  });

  it('canShare faux ou absent : téléchargement direct', async () => {
    const download = vi.fn();
    const share = vi.fn();
    expect(await deliverFile(file, { canShare: () => false, share }, download)).toEqual({ outcome: 'downloaded', fellBack: false });
    expect(await deliverFile(file, {}, download)).toEqual({ outcome: 'downloaded', fellBack: false });
    expect(share).not.toHaveBeenCalled();
    expect(download).toHaveBeenCalledTimes(2);
  });
});
