/*
 * v255 (blog brief, 11 Dec 2026): tree construction as the HTML standard has
 * it - "in body" and the table modes - for an article's tokens
 * (lib/articleHtml reads them). The tree is the one a browser builds from the
 * same HTML: bold or a link that runs on across blocks, what a table can't
 * hold moved in front of it. So what the article shows (bold, links, lines)
 * can be read off it.
 *
 * Not here: svg/math content, select, template, frameset (lib/articleHtml
 * leaves those out before), quirks mode (the page has a doctype). Past
 * `maxDepth` open elements a start tag is ignored, past MAX_FORMATTING
 * formatting elements the oldest is forgotten, and once MAX_REOPEN is spent
 * formatting isn't reopened in later blocks (a browser has no such limits;
 * they keep every step short, and the tree small, on any input).
 */

export type Token =
  | { kind: "text"; raw: string }
  | { kind: "start"; name: string; attrs: Map<string, string>; selfClosing: boolean }
  | { kind: "end"; name: string }
  /** script, style, textarea...: the element, its content left out. */
  | { kind: "raw"; name: string; attrs: Map<string, string> }
  /** A comment or a doctype: no content, but a step (it ends a table's
      pending text, and a line feed after it at the start of a pre stays). */
  | { kind: "comment" };

export interface TElem {
  tag: string;
  attrs: Map<string, string>;
  parent: TElem | null;
  prev: TNode | null;
  next: TNode | null;
  first: TNode | null;
  last: TNode | null;
  /** On the stack of open elements. */
  open: boolean;
}
export interface TText {
  /** As written (character references undecoded). */
  raw: string;
  parent: TElem | null;
  prev: TNode | null;
  next: TNode | null;
}
export type TNode = TElem | TText;

export const isElem = (n: TNode): n is TElem => (n as TElem).tag !== undefined;

const set = (s: string) => new Set(s.split(" "));
const SPECIAL = set(
  "address applet area article aside base basefont bgsound blockquote body br button caption center col colgroup dd " +
    "details dir div dl dt embed fieldset figcaption figure footer form frame frameset h1 h2 h3 h4 h5 h6 head header " +
    "hgroup hr html iframe img input keygen li link listing main marquee menu meta nav noembed noframes noscript " +
    "object ol p param plaintext pre script search section select source style summary table tbody td template " +
    "textarea tfoot th thead title tr track ul wbr xmp",
);
const FORMATTING = set("a b big code em font i nobr s small strike strong tt u");
const SCOPE_STOPS = set("applet caption html table td th marquee object template");
const TABLE_STOPS = set("html table template");
const IMPLIED = set("dd dt li optgroup option p rb rp rt rtc");
const HEADING = set("h1 h2 h3 h4 h5 h6");
const CLOSES_P = set(
  "address article aside blockquote center details dialog dir div dl fieldset figcaption figure footer header " +
    "hgroup main menu nav ol p search section summary ul",
);
const END_BLOCK = set(
  "address article aside blockquote button center details dialog dir div dl fieldset figcaption figure footer " +
    "header hgroup listing main menu nav ol pre search section summary ul",
);
/** Void, after reconstructing the formatting (an image in bold is bold). */
const VOID_INLINE = set("area br embed img keygen wbr input");
/** Void, as they are. */
const VOID_PLAIN = set("param source track base basefont bgsound link meta");
const VOID = new Set([...VOID_INLINE, ...VOID_PLAIN, "hr", "col", "image", "frame"]);
const IGNORED_IN_BODY = set("caption col colgroup frame head tbody td tfoot th thead tr html body");
const FOSTER = set("table tbody tfoot thead tr");
const SECTION = set("tbody tfoot thead");
const CELL = set("td th");
const TABLE_TEXT = set("table tbody template tfoot thead tr");
const TABLE_IGNORED_END = set("body caption col colgroup html tbody td tfoot th thead tr");
const CAPTION_EXIT = set("caption col colgroup tbody td tfoot th thead tr");
const CAPTION_IGNORED_END = set("body col colgroup html tbody td tfoot th thead tr");
const SECTION_EXIT = set("caption col colgroup tbody tfoot thead");
const SECTION_IGNORED_END = set("body caption col colgroup html td th tr");
const ROW_EXIT = set("caption col colgroup tbody tfoot thead tr");
const ROW_IGNORED_END = set("body caption col colgroup html td th");
const CELL_IGNORED_END = set("body caption col colgroup html");
const CELL_EXIT_END = set("table tbody tfoot thead tr");

const MAX_FORMATTING = 64;
/** Formatting left open is reopened in every block after it (bold that never
    ends): at most this much per article, each copy counting 16 plus its
    attributes' length. A real article reopens a few hundred; past it, what
    follows isn't in that formatting. */
const MAX_REOPEN = 1_000_000;

const enum Mode {
  Body,
  Table,
  TableText,
  Caption,
  ColumnGroup,
  TableBody,
  Row,
  Cell,
}
const enum Scope {
  Default,
  ListItem,
  Button,
  Table,
}

const ASCII_SPACE = /^[\t\n\f\r ]*$/;
/** A line feed at the start of text, as written or as a reference. */
const LEADING_LF = /^(?:\n|&#0*10(?![0-9]);?|&#[xX]0*[aA](?![0-9a-fA-F]);?|&NewLine;)/;
/** Spaces, tabs and line breaks at the start of text, as written or as
    references ("&#xa" is a line feed to a browser). */
const LEADING_SPACE = /^(?:[\t\n\f\r ]|&#0*(?:9|1[023]|32)(?![0-9]);?|&#[xX]0*(?:9|[aAcCdD]|20)(?![0-9a-fA-F]);?|&(?:Tab|NewLine);)+/;

function make(tag: string, attrs: Map<string, string>): TElem {
  return { tag, attrs, parent: null, prev: null, next: null, first: null, last: null, open: false };
}

function detach(n: TNode) {
  const p = n.parent;
  if (!p) return;
  if (n.prev) n.prev.next = n.next;
  else p.first = n.next;
  if (n.next) n.next.prev = n.prev;
  else p.last = n.prev;
  n.parent = n.prev = n.next = null;
}

/** Puts `n` in `parent` before `before` (at the end when null). */
function insert(parent: TElem, n: TNode, before: TNode | null) {
  detach(n);
  n.parent = parent;
  n.prev = before ? before.prev : parent.last;
  n.next = before;
  if (n.prev) n.prev.next = n;
  else parent.first = n;
  if (before) before.prev = n;
  else parent.last = n;
}

/** What reopening `el` costs (MAX_REOPEN): worked out once for each element
    as written, whose copies share its attributes. */
const REOPEN_COSTS = new WeakMap<Map<string, string>, number>();
function reopenCost(el: TElem): number {
  let cost = REOPEN_COSTS.get(el.attrs);
  if (cost === undefined) {
    cost = 16;
    for (const [name, value] of el.attrs) cost += 1 + name.length + value.length;
    REOPEN_COSTS.set(el.attrs, cost);
  }
  return cost;
}

function sameAttrs(a: Map<string, string>, b: Map<string, string>): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) if (b.get(k) !== v) return false;
  return true;
}

/** The article's tokens as a browser's tree: the body element. `decode`
    reads character references (to tell whitespace from text). */
export function buildTree(tokens: Token[], decode: (raw: string) => string, maxDepth: number): TElem {
  const body = make("body", new Map());
  body.open = true;
  const stack: TElem[] = [body];
  /** Active formatting elements; null is a marker. */
  const afe: Array<TElem | null> = [];
  let mode = Mode.Body;
  let original = Mode.Body;
  let pending: string[] = [];
  let fostering = false;
  let form: TElem | null = null;
  let skipLF = false;
  /** After </body> or </html> ("after body"): white space goes in as it is,
      without opening the formatting elements again (as Chrome does); the
      first other step goes back to the body. */
  let afterBody = false;
  /** Spent of MAX_REOPEN. */
  let reopened = 0;

  const cur = () => stack[stack.length - 1];
  const push = (el: TElem) => {
    el.open = true;
    stack.push(el);
  };
  const pop = (): TElem => {
    const el = stack.pop()!;
    el.open = false;
    return el;
  };
  const unstack = (el: TElem) => {
    const k = stack.indexOf(el);
    if (k > 0) {
      stack.splice(k, 1);
      el.open = false;
    }
  };

  const inScope = (match: (el: TElem) => boolean, scope = Scope.Default): boolean => {
    for (let k = stack.length - 1; k >= 0; k--) {
      const el = stack[k];
      if (match(el)) return true;
      if (scope === Scope.Table) {
        if (TABLE_STOPS.has(el.tag)) return false;
      } else if (
        SCOPE_STOPS.has(el.tag) ||
        (scope === Scope.ListItem && (el.tag === "ol" || el.tag === "ul")) ||
        (scope === Scope.Button && el.tag === "button")
      ) {
        return false;
      }
    }
    return false;
  };
  const has = (tag: string, scope = Scope.Default) => inScope((el) => el.tag === tag, scope);
  const hasAny = (tags: Set<string>, scope = Scope.Default) => inScope((el) => tags.has(el.tag), scope);

  /** The appropriate place for inserting a node (foster parenting). */
  const where = (target: TElem): [TElem, TNode | null] => {
    if (fostering && FOSTER.has(target.tag)) {
      let k = stack.length - 1;
      while (k > 0 && stack[k].tag !== "table") k--;
      const table = stack[k];
      return table.parent ? [table.parent, table] : [stack[k - 1] ?? body, null];
    }
    return [target, null];
  };
  const insertText = (raw: string) => {
    if (!raw) return;
    const [parent, before] = where(cur());
    const prev = before ? before.prev : parent.last;
    if (prev && !isElem(prev)) prev.raw += raw;
    else insert(parent, { raw, parent: null, prev: null, next: null }, before);
  };
  const insertElement = (tag: string, attrs: Map<string, string>): TElem => {
    const el = make(tag, attrs);
    const [parent, before] = where(cur());
    insert(parent, el, before);
    push(el);
    return el;
  };

  const implied = (except = "") => {
    while (IMPLIED.has(cur().tag) && cur().tag !== except) pop();
  };
  /** Pops until an element `match` accepts has been popped. */
  const popTo = (match: (tag: string) => boolean) => {
    while (stack.length > 1 && !match(pop().tag));
  };
  const closeP = () => {
    implied("p");
    popTo((t) => t === "p");
  };
  const closePInButtonScope = () => {
    if (has("p", Scope.Button)) closeP();
  };

  const pushFormatting = (el: TElem) => {
    const marker = afe.lastIndexOf(null);
    let same = 0;
    let earliest = -1;
    for (let k = afe.length - 1; k > marker; k--) {
      const e = afe[k]!;
      if (e.tag === el.tag && sameAttrs(e.attrs, el.attrs)) {
        same++;
        earliest = k;
      }
    }
    if (same >= 3) afe.splice(earliest, 1);
    else if (afe.length - marker - 1 >= MAX_FORMATTING) afe.splice(marker + 1, 1);
    afe.push(el);
  };
  const reconstruct = () => {
    if (!afe.length || stack.length >= maxDepth) return;
    let k = afe.length - 1;
    const last = afe[k];
    if (last === null || last.open) return;
    while (k > 0) {
      const e = afe[k - 1];
      if (e === null || e.open) break;
      k--;
    }
    for (; k < afe.length && stack.length < maxDepth; k++) {
      const old = afe[k]!;
      const cost = reopenCost(old);
      if (reopened + cost > MAX_REOPEN) return;
      reopened += cost;
      // The copy shares the attributes: nothing changes them once read.
      afe[k] = insertElement(old.tag, old.attrs);
    }
  };
  const clearToMarker = () => {
    while (afe.length && afe.pop() !== null);
  };
  /** Where `x` is in the formatting list, looking back to its last marker,
      or -1: for the formatting element the algorithm found after that
      marker, and the elements above it (opened after it). */
  const afeIndex = (x: TElem) => {
    for (let k = afe.length - 1; k >= 0 && afe[k] !== null; k--) if (afe[k] === x) return k;
    return -1;
  };

  /** The adoption agency algorithm; false: act as "any other end tag". */
  const adoption = (subject: string): boolean => {
    const c = cur();
    // Step 1 asks whether the current node is in the list at all: a marker
    // left behind (a cell closed with a marquee, object or applet still open
    // in it) can stand after it. lastIndexOf: an element is usually last.
    if (c.tag === subject && afe.lastIndexOf(c) < 0) {
      pop();
      return true;
    }
    for (let outer = 0; outer < 8; outer++) {
      let fi = afe.length - 1;
      while (fi >= 0 && afe[fi] !== null && afe[fi]!.tag !== subject) fi--;
      if (fi < 0 || afe[fi] === null) return false;
      const fe = afe[fi]!;
      if (!fe.open) {
        afe.splice(fi, 1);
        return true;
      }
      if (!inScope((el) => el === fe)) return true;
      const si = stack.indexOf(fe);
      let fb = -1;
      for (let k = si + 1; k < stack.length; k++) {
        if (SPECIAL.has(stack[k].tag)) {
          fb = k;
          break;
        }
      }
      if (fb < 0) {
        while (stack.length > si) pop();
        afe.splice(fi, 1);
        return true;
      }
      const furthest = stack[fb];
      const common = stack[si - 1];
      let bookmark = fi;
      let last: TElem = furthest;
      let ni = fb;
      for (let inner = 1; ; inner++) {
        ni--;
        let node = stack[ni];
        if (node === fe) break;
        let ai = afeIndex(node);
        if (inner > 3 && ai >= 0) {
          afe.splice(ai, 1);
          if (ai < bookmark) bookmark--;
          ai = -1;
        }
        if (ai < 0) {
          stack.splice(ni, 1);
          node.open = false;
          continue;
        }
        const clone = make(node.tag, node.attrs);
        afe[ai] = clone;
        stack[ni] = clone;
        clone.open = true;
        node.open = false;
        node = clone;
        if (last === furthest) bookmark = ai + 1;
        insert(node, last, null);
        last = node;
      }
      const [parent, before] = where(common);
      insert(parent, last, before);
      const nfe = make(fe.tag, fe.attrs);
      while (furthest.first) insert(nfe, furthest.first, null);
      insert(furthest, nfe, null);
      const at = afeIndex(fe);
      afe.splice(at, 1);
      if (at < bookmark) bookmark--;
      afe.splice(bookmark, 0, nfe);
      unstack(fe);
      stack.splice(stack.indexOf(furthest) + 1, 0, nfe);
      nfe.open = true;
    }
    return true;
  };

  const anyOtherEnd = (name: string) => {
    for (let k = stack.length - 1; k > 0; k--) {
      const el = stack[k];
      if (el.tag === name) {
        implied(name);
        while (stack.length > k) pop();
        return;
      }
      if (SPECIAL.has(el.tag)) return;
    }
  };

  const startInBody = (name: string, attrs: Map<string, string>) => {
    if (IGNORED_IN_BODY.has(name)) return;
    if (CLOSES_P.has(name)) {
      closePInButtonScope();
      insertElement(name, attrs);
    } else if (HEADING.has(name)) {
      closePInButtonScope();
      if (HEADING.has(cur().tag)) pop();
      insertElement(name, attrs);
    } else if (name === "pre" || name === "listing") {
      closePInButtonScope();
      insertElement(name, attrs);
      skipLF = true;
    } else if (name === "form") {
      if (form) return;
      closePInButtonScope();
      form = insertElement(name, attrs);
    } else if (name === "li" || name === "dd" || name === "dt") {
      for (let k = stack.length - 1; k > 0; k--) {
        const t = stack[k].tag;
        if (name === "li" ? t === "li" : t === "dd" || t === "dt") {
          implied(t);
          popTo((x) => x === t);
          break;
        }
        if (SPECIAL.has(t) && t !== "address" && t !== "div" && t !== "p") break;
      }
      closePInButtonScope();
      insertElement(name, attrs);
    } else if (name === "a") {
      for (let k = afe.length - 1; k >= 0 && afe[k] !== null; k--) {
        const a = afe[k]!;
        if (a.tag !== "a") continue;
        if (!adoption("a")) anyOtherEnd("a");
        const ai = afeIndex(a);
        if (ai >= 0) afe.splice(ai, 1);
        if (a.open) unstack(a);
        break;
      }
      reconstruct();
      pushFormatting(insertElement(name, attrs));
    } else if (FORMATTING.has(name)) {
      reconstruct();
      if (name === "nobr" && has("nobr")) {
        if (!adoption("nobr")) anyOtherEnd("nobr");
        reconstruct();
      }
      pushFormatting(insertElement(name, attrs));
    } else if (name === "applet" || name === "marquee" || name === "object") {
      reconstruct();
      insertElement(name, attrs);
      afe.push(null);
    } else if (name === "table") {
      closePInButtonScope();
      insertElement(name, attrs);
      mode = Mode.Table;
    } else if (VOID_INLINE.has(name)) {
      reconstruct();
      insertElement(name, attrs);
      pop();
    } else if (VOID_PLAIN.has(name)) {
      insertElement(name, attrs);
      pop();
    } else if (name === "hr") {
      closePInButtonScope();
      insertElement(name, attrs);
      pop();
    } else if (name === "image") {
      startInBody("img", attrs);
    } else if (name === "optgroup" || name === "option") {
      if (cur().tag === "option") pop();
      reconstruct();
      insertElement(name, attrs);
    } else if (name === "rb" || name === "rtc" || name === "rp" || name === "rt") {
      if (has("ruby")) implied(name === "rp" || name === "rt" ? "rtc" : "");
      insertElement(name, attrs);
    } else {
      reconstruct();
      insertElement(name, attrs);
    }
  };

  /** An element whose content the tokenizer left out: in, and out again. */
  const rawInBody = (name: string, attrs: Map<string, string>) => {
    if (name === "xmp") {
      closePInButtonScope();
      reconstruct();
    } else if (name === "plaintext") closePInButtonScope();
    insertElement(name, attrs);
    pop();
  };

  const endInBody = (name: string) => {
    if (name === "body" || name === "html") {
      if (mode === Mode.Body && !fostering) afterBody = true;
      return;
    }
    if (END_BLOCK.has(name)) {
      if (!has(name)) return;
      implied();
      popTo((t) => t === name);
    } else if (name === "form") {
      const node = form;
      form = null;
      if (!node || !inScope((el) => el === node)) return;
      implied();
      unstack(node);
    } else if (name === "p") {
      if (!has("p", Scope.Button)) insertElement("p", new Map());
      closeP();
    } else if (name === "li") {
      if (!has("li", Scope.ListItem)) return;
      implied("li");
      popTo((t) => t === "li");
    } else if (name === "dd" || name === "dt") {
      if (!has(name)) return;
      implied(name);
      popTo((t) => t === name);
    } else if (HEADING.has(name)) {
      if (!hasAny(HEADING)) return;
      implied();
      popTo((t) => HEADING.has(t));
    } else if (FORMATTING.has(name)) {
      if (!adoption(name)) anyOtherEnd(name);
    } else if (name === "applet" || name === "marquee" || name === "object") {
      if (!has(name)) return;
      implied();
      popTo((t) => t === name);
      clearToMarker();
    } else if (name === "br") {
      reconstruct();
      insertElement("br", new Map());
      pop();
    } else anyOtherEnd(name);
  };

  const inBody = (t: Token) => {
    if (t.kind === "text") {
      reconstruct();
      insertText(t.raw);
    } else if (t.kind === "start") startInBody(t.name, t.attrs);
    else if (t.kind === "raw") rawInBody(t.name, t.attrs);
    else if (t.kind === "end") endInBody(t.name);
  };
  const foster = (t: Token) => {
    fostering = true;
    inBody(t);
    fostering = false;
  };

  const clearTo = (tags: Set<string>) => {
    while (stack.length > 1 && !tags.has(cur().tag)) pop();
  };
  const TABLE_CONTEXT = set("table template html");
  const SECTION_CONTEXT = set("tbody tfoot thead template html");
  const ROW_CONTEXT = set("tr template html");

  const resetMode = () => {
    for (let k = stack.length - 1; k > 0; k--) {
      const t = stack[k].tag;
      if (CELL.has(t)) return void (mode = Mode.Cell);
      if (t === "tr") return void (mode = Mode.Row);
      if (SECTION.has(t)) return void (mode = Mode.TableBody);
      if (t === "caption") return void (mode = Mode.Caption);
      if (t === "colgroup") return void (mode = Mode.ColumnGroup);
      if (t === "table") return void (mode = Mode.Table);
    }
    mode = Mode.Body;
  };

  const inTable = (t: Token) => {
    if (t.kind === "text") {
      if (!TABLE_TEXT.has(cur().tag)) return foster(t);
      original = mode;
      mode = Mode.TableText;
      pending = [t.raw];
      return;
    }
    if (t.kind === "raw") {
      if (t.name !== "script" && t.name !== "style") return foster(t);
      insertElement(t.name, t.attrs);
      pop();
      return;
    }
    if (t.kind === "comment") return;
    const n = t.name;
    if (t.kind === "start") {
      if (n === "caption") {
        clearTo(TABLE_CONTEXT);
        afe.push(null);
        insertElement(n, t.attrs);
        mode = Mode.Caption;
      } else if (n === "colgroup") {
        clearTo(TABLE_CONTEXT);
        insertElement(n, t.attrs);
        mode = Mode.ColumnGroup;
      } else if (n === "col") {
        clearTo(TABLE_CONTEXT);
        insertElement("colgroup", new Map());
        mode = Mode.ColumnGroup;
        process(t);
      } else if (SECTION.has(n)) {
        clearTo(TABLE_CONTEXT);
        insertElement(n, t.attrs);
        mode = Mode.TableBody;
      } else if (CELL.has(n) || n === "tr") {
        clearTo(TABLE_CONTEXT);
        insertElement("tbody", new Map());
        mode = Mode.TableBody;
        process(t);
      } else if (n === "table") {
        if (!has("table", Scope.Table)) return;
        popTo((x) => x === "table");
        resetMode();
        process(t);
      } else if (n === "input" && (t.attrs.get("type") ?? "").toLowerCase() === "hidden") {
        insertElement(n, t.attrs);
        pop();
      } else if (n === "form") {
        if (form) return;
        form = insertElement(n, t.attrs);
        pop();
      } else foster(t);
      return;
    }
    if (n === "table") {
      if (!has("table", Scope.Table)) return;
      popTo((x) => x === "table");
      resetMode();
    } else if (!TABLE_IGNORED_END.has(n)) foster(t);
  };

  const flushTableText = () => {
    const raw = pending.join("");
    pending = [];
    mode = original;
    if (!raw) return;
    if (ASCII_SPACE.test(decode(raw))) insertText(raw);
    else foster({ kind: "text", raw });
  };

  const closeCaption = (): boolean => {
    if (!has("caption", Scope.Table)) return false;
    implied();
    popTo((x) => x === "caption");
    clearToMarker();
    mode = Mode.Table;
    return true;
  };
  const inCaption = (t: Token) => {
    if (t.kind === "end" && t.name === "caption") closeCaption();
    else if ((t.kind === "start" && CAPTION_EXIT.has(t.name)) || (t.kind === "end" && t.name === "table")) {
      if (closeCaption()) process(t);
    } else if (!(t.kind === "end" && CAPTION_IGNORED_END.has(t.name))) inBody(t);
  };

  const inColumnGroup = (t: Token) => {
    if (t.kind === "text") {
      // Whitespace stays in the column group; the rest is the table's.
      const k = LEADING_SPACE.exec(t.raw)?.[0].length ?? 0;
      insertText(t.raw.slice(0, k));
      if (k === t.raw.length) return;
      t = { kind: "text", raw: t.raw.slice(k) };
    } else if (t.kind === "start" && t.name === "col") {
      insertElement("col", t.attrs);
      pop();
      return;
    } else if (t.kind === "start" && t.name === "html") {
      return; // read as in the body: its attributes go to the page's <html>
    } else if (t.kind === "end" && (t.name === "colgroup" || t.name === "col")) {
      if (t.name === "colgroup" && cur().tag === "colgroup") {
        pop();
        mode = Mode.Table;
      }
      return;
    }
    if (cur().tag !== "colgroup") return;
    pop();
    mode = Mode.Table;
    process(t);
  };

  const inTableBody = (t: Token) => {
    if (t.kind === "start") {
      const n = t.name;
      if (n === "tr") {
        clearTo(SECTION_CONTEXT);
        insertElement(n, t.attrs);
        mode = Mode.Row;
        return;
      }
      if (CELL.has(n)) {
        clearTo(SECTION_CONTEXT);
        insertElement("tr", new Map());
        mode = Mode.Row;
        return process(t);
      }
      if (SECTION_EXIT.has(n)) {
        if (!hasAny(SECTION, Scope.Table)) return;
        clearTo(SECTION_CONTEXT);
        pop();
        mode = Mode.Table;
        return process(t);
      }
    } else if (t.kind === "end") {
      const n = t.name;
      if (SECTION.has(n)) {
        if (!has(n, Scope.Table)) return;
        clearTo(SECTION_CONTEXT);
        pop();
        mode = Mode.Table;
        return;
      }
      if (n === "table") {
        if (!hasAny(SECTION, Scope.Table)) return;
        clearTo(SECTION_CONTEXT);
        pop();
        mode = Mode.Table;
        return process(t);
      }
      if (SECTION_IGNORED_END.has(n)) return;
    }
    inTable(t);
  };

  const endRow = () => {
    clearTo(ROW_CONTEXT);
    pop();
    mode = Mode.TableBody;
  };
  const inRow = (t: Token) => {
    if (t.kind === "start") {
      const n = t.name;
      if (CELL.has(n)) {
        clearTo(ROW_CONTEXT);
        insertElement(n, t.attrs);
        mode = Mode.Cell;
        afe.push(null);
        return;
      }
      if (ROW_EXIT.has(n)) {
        if (!has("tr", Scope.Table)) return;
        endRow();
        return process(t);
      }
    } else if (t.kind === "end") {
      const n = t.name;
      if (n === "tr") {
        if (has("tr", Scope.Table)) endRow();
        return;
      }
      if (n === "table") {
        if (!has("tr", Scope.Table)) return;
        endRow();
        return process(t);
      }
      if (SECTION.has(n)) {
        if (!has(n, Scope.Table) || !has("tr", Scope.Table)) return;
        endRow();
        return process(t);
      }
      if (ROW_IGNORED_END.has(n)) return;
    }
    inTable(t);
  };

  const closeCell = () => {
    implied();
    popTo((x) => CELL.has(x));
    clearToMarker();
    mode = Mode.Row;
  };
  const inCell = (t: Token) => {
    if (t.kind === "end") {
      const n = t.name;
      if (CELL.has(n)) {
        if (!has(n, Scope.Table)) return;
        implied();
        popTo((x) => x === n);
        clearToMarker();
        mode = Mode.Row;
        return;
      }
      if (CELL_IGNORED_END.has(n)) return;
      if (CELL_EXIT_END.has(n)) {
        if (!has(n, Scope.Table)) return;
        closeCell();
        return process(t);
      }
    } else if (t.kind === "start" && CAPTION_EXIT.has(t.name)) {
      if (!hasAny(CELL, Scope.Table)) return;
      closeCell();
      return process(t);
    }
    inBody(t);
  };

  function process(t: Token): void {
    if (t.kind === "comment") {
      if (mode === Mode.TableText) flushTableText();
      return;
    }
    if (afterBody) {
      if ((t.kind === "end" || t.kind === "start") && (t.name === "html" || (t.kind === "end" && t.name === "body"))) return;
      if (t.kind === "text") {
        const k = LEADING_SPACE.exec(t.raw)?.[0].length ?? 0;
        if (k) insertText(t.raw.slice(0, k));
        if (k === t.raw.length) return;
        t = { kind: "text", raw: t.raw.slice(k) };
      }
      afterBody = false;
    }
    switch (mode) {
      case Mode.Body:
        return inBody(t);
      case Mode.Table:
        return inTable(t);
      case Mode.TableText:
        if (t.kind === "text") pending.push(t.raw);
        else {
          flushTableText();
          process(t);
        }
        return;
      case Mode.Caption:
        return inCaption(t);
      case Mode.ColumnGroup:
        return inColumnGroup(t);
      case Mode.TableBody:
        return inTableBody(t);
      case Mode.Row:
        return inRow(t);
      case Mode.Cell:
        return inCell(t);
    }
  }

  for (let t of tokens) {
    if (skipLF) {
      // A line feed right after <pre> or <listing> isn't content.
      skipLF = false;
      if (t.kind === "text") {
        const raw = t.raw.replace(LEADING_LF, "");
        if (!raw) continue;
        t = { kind: "text", raw };
      }
    }
    if (t.kind === "start" && !VOID.has(t.name) && stack.length >= maxDepth) continue;
    process(t);
  }
  if ((mode as Mode) === Mode.TableText) flushTableText(); // (set by the steps above)
  return body;
}
