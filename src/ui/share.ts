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
  /** The picture already made into a file, by whoever had the time before the sheet opened. */
  file?: Promise<File | undefined>;
  /**
   * True to hand it to the phone's own share sheet without a press on SHARE: when the press
   * that opened this sheet is let go, which is the one moment a browser allows it. Where that
   * does not work, the sheet is there with its buttons.
   */
  auto?: boolean;
  /** What the last button says, when closing the sheet leads on to something. */
  done?: string;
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

/** A painted picture as a file that can leave the page. */
export function toFile(canvas: HTMLCanvasElement, name: string): Promise<File | undefined> {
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
  /** True while the press that opened the sheet is still to be let go, on a card that asked to go out by itself. */
  let auto = false;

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
  const send = async (unasked = false): Promise<void> => {
    if (!card) return;
    auto = false;
    const sent = card;
    const data: ShareData = { text: sent.text };
    if (file && navigator.canShare?.({ files: [file] })) data.files = [file];
    try {
      await navigator.share(data);
      counter.event(`share-${sent.what}-send`);
      if (card !== sent) return;
      say(STR.share.sent);
      // What is left to do is to close the sheet.
      focus = buttons.length - 1;
      paintFocus();
    } catch (e) {
      // Closing the phone's sheet without choosing is not a failure, and neither is a phone
      // that would not open it unasked: the button is right there.
      if (unasked || (e instanceof DOMException && e.name === 'AbortError')) return;
      say(STR.share.again);
    }
  };
  /** The press that opened the sheet was let go: the card goes out now, if it asked to and is ready. */
  const letGo = (): void => {
    if (!auto) return;
    auto = false;
    if (open && sendButton && !sendButton.disabled && file) void send(true);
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
  const closeButton = button(STR.share.close, () => close());

  function paintFocus(): void {
    buttons.forEach((b, i) => b.classList.toggle('on', i === focus));
  }

  const close = (): void => {
    if (!open) return;
    open = false;
    auto = false;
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
      auto = next.auto === true && sendButton !== undefined;
      focus = 0;
      say('');
      paintFocus();
      closeButton.textContent = next.done ?? STR.share.close;
      root.hidden = false;
      if (sendButton) sendButton.disabled = true;
      saveButton.disabled = true;
      const paint = (): Promise<File | undefined> => next.picture().then((canvas) => toFile(canvas, next.fileName));
      void (next.file ? next.file.catch(() => undefined).then((made) => made ?? paint()) : paint())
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
      if (down) {
        armed = true;
        auto = false;
      } else if (armed) {
        armed = false;
        buttons[focus]?.click();
      } else letGo();
      return;
    }
    if (!down) return;
    const step = intent === 'duck' ? 1 : -1;
    do focus = (focus + step + buttons.length) % buttons.length;
    while (buttons[focus]!.disabled);
    paintFocus();
  });
  // A tap on the play view opens the sheet as well as a button does, and is let go like this.
  window.addEventListener('pointerup', letGo);
  window.addEventListener('keydown', (e) => {
    if (open && e.code === 'Escape') {
      e.stopImmediatePropagation();
      close();
    }
  }, true);
}
