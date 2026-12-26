/*
 * v267 (owner, 23 Dec 2026): the shop with Chrome's translation on.
 *
 * Chrome (Google Translate) changes the page behind React's back, and it does so
 * in one of two ways:
 * - the usual one puts a <font> with the translation in front of every text and
 *   takes the text itself out;
 * - the new one (1% of visitors in December 2026, 40% in Chrome's beta) writes into
 *   the texts and makes every sentence of several parts anew: other order, more
 *   texts, some left out.
 * React still holds its own texts. Changing one that is no longer there changed
 * nothing on the screen (3 in the bag, "2" shown); taking it out threw an error,
 * and the shopper got "This page didn't load": that is how Add to Bag ended on
 * every translated product page.
 *
 * So on a translated page, and only there, this remembers how the page itself
 * made each sentence that Chrome changed: its parts, in order, and their words.
 * - What React does counts for that, not for what Chrome made of it.
 * - A sentence React changed goes back to the shop's own words as a whole, since
 *   Chrome moves words and numbers from one part to another. Chrome translates
 *   it anew some tenths of a second later. (It never translates the same text
 *   twice, so the words go back as new texts. The new way never translates a
 *   changed sentence of several parts again: that one stays in English.)
 * - Never a wrong number: once React changed a sentence, a translation that hasn't
 *   got the same digits as the shop's words isn't shown. (In others Google may
 *   say "50% off" for "half price".)
 * A sentence, for Chrome and so here: the text in one block, through everything
 * inline in it.
 *
 * Nothing here runs until Chrome says that it translates (a class on <html>, just
 * before it asks Google): for everyone else the page is untouched.
 */

/** Chrome's word on <html> for a translated page. */
const TRANSLATED = /\btranslated-(?:ltr|rtl)\b/;

/** Called before the page wakes up (router.tsx). Does nothing on the server. */
export function withstandTranslation(): void {
  if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
  const html = document.documentElement;
  if (TRANSLATED.test(html.className)) return install();
  const wait = new MutationObserver(() => {
    if (!TRANSLATED.test(html.className)) return;
    wait.disconnect();
    install();
  });
  wait.observe(html, { attributes: true, attributeFilter: ["class"] });
}

const isText = (n: Node | null | undefined): n is Text => n?.nodeType === 3;
const isFont = (n: Node | null | undefined): n is Element => n?.nodeName === "FONT";
const isInline = (n: Node): n is HTMLElement =>
  n instanceof HTMLElement && !isFont(n) && /^(inline|contents)$/.test(getComputedStyle(n).display);

/** The digits in there, whatever the script: "£1,049" and "1.049 £" have the same. */
function digits(words: string): string {
  const all: number[] = [];
  for (const c of words) {
    if (!/\p{Nd}/u.test(c)) continue;
    const at = c.codePointAt(0)!;
    let n = 0;
    while (n < 9 && /\p{Nd}/u.test(String.fromCodePoint(at - n - 1))) n++;
    all.push(n);
  }
  return all.sort().join("");
}

let installed = false;

function install(): void {
  if (installed) return;
  installed = true;

  const html = document.documentElement;
  const node = Node.prototype;
  const { appendChild, insertBefore, removeChild } = node;
  const nodeValue = Object.getOwnPropertyDescriptor(node, "nodeValue")!;
  const textContent = Object.getOwnPropertyDescriptor(node, "textContent")!;
  const innerHTML = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML")!;
  /** What it says on the screen. */
  const shownIn = (text: Text): string => nodeValue.get!.call(text) ?? "";
  const write = (text: Text, words: string) => {
    if (shownIn(text) !== words) nodeValue.set!.call(text, words);
  };

  /** Where the page's own children aren't the ones on the screen: the page's own. */
  const partsOf = new WeakMap<Node, Node[]>();
  /** And back: whose list a node is in. */
  const homeOf = new WeakMap<Node, Node>();
  /** What a text of the page says, once Chrome has touched it. */
  const says = new WeakMap<Text, string>();
  const wordsOf = (own: Text) => says.get(own) ?? shownIn(own);
  /** A new text with the same words, and the page's own text it stands for. */
  const ownOf = new WeakMap<Node, Text>();
  const copyOf = new WeakMap<Text, Text>();
  /** The usual way: the translation in a text's place. */
  const fontOf = new WeakMap<Node, Element>();
  /** Which way Chrome does it. Not known before its first answer. */
  let way: "" | "fonts" | "new" = "";
  /** Does Chrome translate now, or did she choose "Show original"? */
  let on = true;
  let mark = "translated-ltr";

  const keepParts = (parent: Node, list: Node[]) => {
    partsOf.set(parent, list);
    // Not in a copy that Chrome made of an element: its texts still belong where they were.
    for (const n of list) if (!homeNow(n)) homeOf.set(n, parent);
  };
  const homeNow = (n: Node): Node | null => {
    const home = homeOf.get(n);
    return home && partsOf.get(home)?.includes(n) ? home : null;
  };

  /* ---- Chrome at work ---- */

  /** The children before these changes: the changes undone, the last one first. */
  const childrenBefore = (parent: Node, records: MutationRecord[]): Node[] => {
    const list: Node[] = [...parent.childNodes];
    for (const { addedNodes, removedNodes, nextSibling } of records.reverse()) {
      const next = nextSibling ? list.indexOf(nextSibling) : -1;
      const end = next < 0 ? list.length : next;
      list.splice(end - addedNodes.length, addedNodes.length, ...removedNodes);
    }
    return list;
  };

  const chromeDid = (records: MutationRecord[]) => {
    const lists = new Map<Node, MutationRecord[]>();
    const before = new Map<Text, string>();
    /** Where the usual way put the page's texts back, with the words it remembers. */
    const restored = new Set<Node>();
    let words = false;
    for (const r of records) {
      const { target } = r;
      if (r.type === "characterData") {
        if (isText(target) && !isFont(target.parentNode) && !before.has(target))
          before.set(target, r.oldValue ?? "");
      } else if (!isFont(target) && target !== document.body && target !== document.head) {
        const list = lists.get(target);
        if (list) list.push(r);
        else lists.set(target, [r]);
        for (const n of r.addedNodes)
          if (way === "fonts" && isText(n) && (says.has(n) || ownOf.has(n))) restored.add(target);
        for (const n of [...r.addedNodes, ...r.removedNodes]) {
          if (isText(n) || isFont(n) || hasWords(n)) words = true;
          if (isFont(n)) way = "fonts";
          if (isText(n) && !n.parentNode && isFont(r.previousSibling))
            fontOf.set(n, r.previousSibling);
        }
      }
    }
    // Nothing about words: some other script at work, not Chrome.
    if (!words && !before.size) return;
    way ||= "new";
    for (const [text, was] of before) if (!ownOf.has(text) && !says.has(text)) says.set(text, was);
    for (const [parent, changes] of lists) {
      if (partsOf.has(parent)) continue;
      const list = childrenBefore(parent, changes);
      for (const n of list) if (isText(n) && !ownOf.has(n) && !says.has(n)) says.set(n, shownIn(n));
      keepParts(parent, list);
    }

    const translated = TRANSLATED.exec(html.className)?.[0];
    if (translated) {
      on = true;
      mark = translated;
      check(lists.keys());
      // She chose another language: the old words back and translated anew, in one go.
      for (const n of restored) touch(n);
    } else {
      // "Show original": the page as it is by now, not as it was when translated.
      on = false;
      for (const n of lists.keys()) touch(n);
      for (const text of before.keys()) touch(text.parentNode);
    }
  };
  const seen = new MutationObserver(chromeDid);
  seen.observe(document, {
    childList: true,
    subtree: true,
    characterData: true,
    characterDataOldValue: true,
  });
  /** What the page and this file do isn't Chrome's work: called right after it. */
  const mine = () => void seen.takeRecords();
  /** What Chrome has just done comes first: called before the page's next change. */
  const theirs = () => {
    const records = seen.takeRecords();
    if (records.length) chromeDid(records);
  };

  /* ---- one sentence ---- */

  /** What it is in. A part that Chrome left out counts where it belongs. */
  const around = (n: Node): Node | null =>
    n.isConnected ? n.parentNode : (homeNow(n) ?? n.parentNode);
  /** The block around it. */
  const blockOf = (n: Node | null): Element | null => {
    let e = n;
    while (e && (!e.isConnected || isInline(e))) e = around(e);
    return e instanceof Element ? e : null;
  };
  const read = (parent: Node, own: boolean): string => {
    let words = "";
    for (const n of (own && partsOf.get(parent)) || parent.childNodes) {
      if (isText(n)) words += own ? wordsOf(ownOf.get(n) ?? n) : shownIn(n);
      else if (isFont(n)) words += n.textContent;
      else if (isInline(n) || (own && !n.isConnected)) words += read(n, own);
    }
    return words;
  };

  /** Back to the page's own parts and words. As new texts if Chrome is to
      translate them (again): these it gives back. */
  const renew = (parent: Node, anew: boolean): Text[] => {
    const copies: Text[] = [];
    const list = partsOf.get(parent) ?? [...parent.childNodes].map((n) => ownOf.get(n) ?? n);
    const show = list.map((n) => {
      if (!isText(n)) return n;
      const words = wordsOf(n);
      // A lone space stays: Chrome leaves it alone too.
      if (!anew || !words.trim()) {
        write(n, words);
        return n;
      }
      const copy = document.createTextNode(words);
      // Chrome may still write its answer into the page's own text, out of sight.
      says.set(n, words);
      copyOf.set(n, copy);
      ownOf.set(copy, n);
      copies.push(copy);
      return copy;
    });
    let at = parent.firstChild;
    for (const n of show) {
      if (n === at) at = at.nextSibling;
      else insertBefore.call(parent, n, at);
    }
    while (at) {
      const next = at.nextSibling;
      removeChild.call(parent, at);
      at = next;
    }
    if (show.every((n, i) => n === list[i])) partsOf.delete(parent);
    else keepParts(parent, list);
    for (const n of show) if (isInline(n)) copies.push(...renew(n, anew));
    return copies;
  };

  /** The texts of a sentence, as they stand there now. */
  const textsIn = (parent: Node): Text[] =>
    [...parent.childNodes].flatMap((n) =>
      isText(n) ? (shownIn(n).trim() ? [n] : []) : isInline(n) ? textsIn(n) : [],
    );
  /** The sentences React changed, each with the texts it last got. */
  const renewed = new WeakMap<Element, Text[]>();
  /** Is Chrome's sentence still the page's? */
  const check = (parents: Iterable<Node>) => {
    const blocks = new Set([...parents].map(blockOf));
    for (const block of blocks) {
      const texts = block && renewed.get(block);
      if (!texts) continue;
      // The new way writes into the texts it asked about. None of these: it asked
      // before they came, about older words.
      const older = way === "new" && texts.length > 0 && !texts.some((t) => block.contains(t));
      const own = read(block, true);
      const shown = read(block, false);
      if (older || (!own.trim() && shown.trim()) || digits(own) !== digits(shown))
        renew(block, false);
    }
    mine();
  };

  /* ---- the page at work ---- */

  /* Where something changed: put right as soon as React is through with all of its
     changes, and before the screen is drawn. */
  let changed = new Map<Node, boolean>();
  /** whole: false if everything in there is new, so that it only matters where
      it is part of a sentence around it. */
  const touch = (parent: Node | null | undefined, whole = true) => {
    let e = parent;
    while (e && !e.isConnected) e = around(e);
    if (!parent || !e || isFont(parent)) return;
    if (!changed.size) queueMicrotask(putRight);
    changed.set(parent, whole || !!changed.get(parent));
  };
  const putRight = () => {
    theirs();
    // React can take Chrome's word off <html>; Chrome goes on translating.
    if (TRANSLATED.test(html.className)) on = true;
    else if (on) html.classList.add(mark);
    const blocks = new Set<Element>();
    for (const [n, whole] of changed) {
      const block = whole || !n.isConnected || isInline(n) ? blockOf(n) : null;
      if (block) blocks.add(block);
      else if (n instanceof Element) renewed.set(n, textsIn(n));
    }
    changed = new Map();
    for (const block of blocks) renewed.set(block, renew(block, on));
    mine();
  };

  /** Has it any words, on the screen or in the page's own version of it? */
  const hasWords = (n: Node): boolean =>
    isText(n)
      ? !!wordsOf(ownOf.get(n) ?? n).trim()
      : n instanceof Element &&
        (!!n.textContent?.trim() ||
          partsOf.has(n) ||
          [...n.querySelectorAll("*")].some((e) => partsOf.has(e)));

  /** A number or a clock which the translation shows as it is: the new one goes
      straight in, or a countdown would flicker between two languages. */
  const writeInto = (own: Text, words: string): boolean => {
    const was = wordsOf(own).trim();
    if (!on || !says.has(own) || !was || !words.trim() || /\p{L}/u.test(was + words)) return false;
    const text = copyOf.get(own);
    let shown: Node | undefined = text?.parentNode ? text : own;
    if (way !== "new") shown = fontOf.get(text ?? own);
    if (!shown?.isConnected || isFont(shown.parentNode)) return false;
    while (shown.childNodes.length === 1) shown = shown.firstChild!;
    if (!isText(shown) || shownIn(shown).trim() !== was) return false;
    const now = shownIn(shown).replace(was, () => words.trim());
    says.set(own, words);
    write(own, words);
    write(shown, now);
    mine();
    // An answer about the older number may still be on its way.
    const block = blockOf(shown.parentNode);
    if (block && !renewed.has(block)) renewed.set(block, []);
    return true;
  };

  const setWords = (text: Text, words: string) => {
    const own = ownOf.get(text) ?? text;
    // Chrome's own words. (It parks some of the page's texts there as well.)
    if (isFont(text.parentNode) && !says.has(own)) return write(text, words);
    if (writeInto(own, words)) return;
    if (says.has(own) || own !== text) says.set(own, words);
    write(own, words);
    mine();
    touch(homeNow(own) ?? own.parentNode);
  };

  /** It leaves the place it had in the page's own version of a sentence. */
  const leave = (n: Node) => {
    const home = homeNow(n);
    if (home) partsOf.get(home)!.splice(partsOf.get(home)!.indexOf(n), 1);
    homeOf.delete(n);
    touch(home ?? n.parentNode);
  };

  const put = (parent: Node, child: Node, next: Node | null) => {
    const nodes = child.nodeType === 11 ? [...child.childNodes] : [child];
    if (child.parentNode || homeOf.has(child)) leave(child);
    const list = partsOf.get(parent);
    const own = next && (ownOf.get(next) ?? next);
    const i = list ? (own ? list.indexOf(own) : list.length) : -1;
    if (list && i >= 0) {
      const at = list.slice(i).find((n) => n.parentNode === parent) ?? null;
      insertBefore.call(parent, child, at);
      list.splice(i, 0, ...nodes);
      for (const n of nodes) homeOf.set(n, parent);
    } else {
      insertBefore.call(parent, child, next);
      if (list) partsOf.delete(parent);
    }
    for (const n of nodes) if (isText(n) && says.has(n)) write(n, wordsOf(n));
    mine();
    if (parent.isConnected && (list || nodes.some(hasWords))) touch(parent);
  };

  /** All that is in there now is new. */
  const allNew = (parent: Node) => {
    partsOf.delete(parent);
    mine();
    touch(parent, false);
  };

  Object.defineProperties(node, {
    nodeValue: {
      ...nodeValue,
      // The page always reads its own words, never what Chrome made of them: its own
      // language switch (lib/preferences) looks at every text that changes.
      get(this: Node): string | null {
        theirs();
        const own = isText(this) ? (ownOf.get(this) ?? this) : null;
        return own && says.has(own) ? wordsOf(own) : nodeValue.get!.call(this);
      },
      set(this: Node, words: string | null) {
        theirs();
        if (isText(this)) setWords(this, words ?? "");
        else nodeValue.set!.call(this, words);
      },
    },
    textContent: {
      ...textContent,
      set(this: Node, words: string | null) {
        theirs();
        if (isText(this)) return setWords(this, words ?? "");
        textContent.set!.call(this, words);
        allNew(this);
      },
    },
  });
  // Finished HTML, such as a product's description.
  Object.defineProperty(Element.prototype, "innerHTML", {
    ...innerHTML,
    set(this: Element, html: string) {
      theirs();
      innerHTML.set!.call(this, html);
      allNew(this);
    },
  });
  node.removeChild = function <T extends Node>(this: Node, child: T): T {
    theirs();
    const list = partsOf.get(this);
    const own: Node = (child && ownOf.get(child)) ?? child;
    const words = !!child && (!!list || hasWords(child));
    if (list?.includes(own)) {
      list.splice(list.indexOf(own), 1);
      homeOf.delete(own);
      if (child.parentNode) removeChild.call(child.parentNode, child);
      if (!list.length) {
        // Empty for React, so really empty: it looks before it writes one text in.
        textContent.set!.call(this, "");
        partsOf.delete(this);
      }
    } else {
      removeChild.call(this, child);
      // React clearing away a part it couldn't wake up: what is there now counts.
      partsOf.delete(this);
    }
    mine();
    if (words) touch(this);
    return child;
  };
  node.insertBefore = function <T extends Node>(this: Node, child: T, next: Node | null): T {
    theirs();
    if (child instanceof Node) put(this, child, next ?? null);
    else insertBefore.call(this, child, next);
    return child;
  };
  node.appendChild = function <T extends Node>(this: Node, child: T): T {
    theirs();
    if (child instanceof Node) put(this, child, null);
    else appendChild.call(this, child);
    return child;
  };
}
