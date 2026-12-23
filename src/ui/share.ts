import { counter } from '../counter';
import type { Intents } from '../input/intents';
import { STR } from '../strings';

/**
 * The share sheet, laid over the play view like the pause menu: the picture that goes out, and
 * what to do with it. It is plain HTML because a browser hands something to the phone's own
 * share sheet only from inside a tap, which the game loop, a frame later, is not.
 */
export interface ShareCard {
  /** What is being shared, for the counter: a run, the game, a sticker, the album. */
  what: 'run' | 'game' | 'sticker' | 'album';
  /** Paints the picture. Called once, when the sheet opens. */
  picture: () => Promise<HTMLCanvasElement>;
  /** The text that goes with it, its link included. */
  text: string;
  /** The picture's name as a file, without its ending. */
  fileName: string;
}

interface Sheet {
  readonly isOpen: boolean;
  open(card: ShareCard): void;
  close(): void;
}

let sheet: Sheet = { isOpen: false, open: () => undefined, close: () => undefined };

/** The one share sheet. Scenes ask it to open, and hold still while it is. */
export const shareSheet: Sheet = {
  get isOpen() {
    return sheet.isOpen;
  },
  open: (card) => sheet.open(card),
  close: () => sheet.close(),
};

function toFile(canvas: HTMLCanvasElement, name: string): Promise<File | undefined> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ? new File([blob], `${name}.png`, { type: 'image/png' }) : undefined), 'image/png');
  });
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // An older browser, or a page that may not use the clipboard: the long way round.
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area);
    area.select();
    let done = false;
    try {
      done = document.execCommand('copy');
    } catch {
      done = false;
    }
    area.remove();
    return done;
  }
}

export function setupShareSheet(view: HTMLElement, intents: Intents): void {
  const root = document.createElement('div');
  root.id = 'share';
  root.hidden = true;
  const panel = document.createElement('div');
  panel.className = 'sheet';
  const picture = document.createElement('img');
  picture.alt = '';
  picture.draggable = false;
  const status = document.createElement('p');
  const row = document.createElement('div');
  row.className = 'row';
  panel.append(picture, status, row);
  root.append(panel);
  view.append(root);

  let open = false;
  let card: ShareCard | undefined;
  let file: File | undefined;
  let url: string | undefined;
  let focus = 0;
  /** Sprint acts when it is let go, and only if it went down with the sheet already open. */
  let armed = false;

  const buttons: HTMLButtonElement[] = [];
  const button = (label: string, act: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', act);
    row.append(b);
    buttons.push(b);
    return b;
  };

  const say = (text: string): void => {
    status.textContent = text;
  };

  const canSend = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const send = async (): Promise<void> => {
    if (!card) return;
    const data: ShareData = { text: card.text };
    if (file && navigator.canShare?.({ files: [file] })) data.files = [file];
    const what = card.what;
    try {
      await navigator.share(data);
      counter.event(`share-${what}-send`);
    } catch (e) {
      // Closing the phone's sheet without choosing is not a failure.
      if (e instanceof DOMException && e.name === 'AbortError') return;
      say(STR.share.again);
    }
  };
  const sendButton = canSend ? button(STR.share.send, () => void send()) : undefined;
  button(STR.share.copy, () => {
    if (!card) return;
    const what = card.what;
    void copy(card.text).then((ok) => {
      if (!ok) return;
      say(STR.share.copied);
      counter.event(`share-${what}-copy`);
    });
  });
  const saveButton = button(STR.share.save, () => {
    if (!url || !card) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${card.fileName}.png`;
    a.click();
    say(STR.share.saved);
    counter.event(`share-${card.what}-save`);
  });
  button(STR.share.close, () => close());

  const paintFocus = (): void => buttons.forEach((b, i) => b.classList.toggle('on', i === focus));

  const close = (): void => {
    if (!open) return;
    open = false;
    root.hidden = true;
    card = undefined;
    file = undefined;
    if (url) URL.revokeObjectURL(url);
    url = undefined;
    picture.removeAttribute('src');
    intents.flush();
  };

  sheet = {
    get isOpen() {
      return open;
    },
    open: (next) => {
      if (open) close();
      open = true;
      card = next;
      armed = false;
      focus = 0;
      say('');
      paintFocus();
      root.hidden = false;
      if (sendButton) sendButton.disabled = true;
      saveButton.disabled = true;
      void next
        .picture()
        .then((canvas) => toFile(canvas, next.fileName))
        .then((made) => {
          if (card !== next || !made) return;
          file = made;
          url = URL.createObjectURL(made);
          picture.src = url;
          saveButton.disabled = false;
        })
        .catch(() => undefined)
        .finally(() => {
          // With no picture the text can still go out.
          if (card === next && sendButton) sendButton.disabled = false;
        });
    },
    close,
  };

  // The three buttons of the frame work the sheet too: Duck and Jump choose, Sprint presses.
  intents.onChange((intent, down) => {
    if (!open) return;
    if (intent === 'sprint') {
      if (down) armed = true;
      else if (armed) {
        armed = false;
        buttons[focus]?.click();
      }
      return;
    }
    if (!down) return;
    const step = intent === 'duck' ? 1 : -1;
    do focus = (focus + step + buttons.length) % buttons.length;
    while (buttons[focus]!.disabled);
    paintFocus();
  });
  window.addEventListener('keydown', (e) => {
    if (open && e.code === 'Escape') {
      e.stopImmediatePropagation();
      close();
    }
  }, true);
}
