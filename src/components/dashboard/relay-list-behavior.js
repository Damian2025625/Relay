import { Extension, InputRule } from "@tiptap/core";
import { OrderedList } from "@tiptap/extension-list";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Fragment } from "@tiptap/pm/model";

/* ------------------------------------------------------------------
   Numbered lists that behave like Word.

   1. Backspace on a numbered line removes the NUMBER first and keeps the text
      lined up under the previous item. A second Backspace on an empty line then
      moves it out to the margin.
   2. A list can "Continue numbering" from the list above it (and stays linked,
      so adding an item above renumbers it), or "Restart at 1", or "Start at N".
   ------------------------------------------------------------------ */

/* Ordered list with a "continued" flag. The `start` number itself is already built into TipTap. */
export const RelayOrderedList = OrderedList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      continued: {
        default: false,
        parseHTML: (el) => el.getAttribute("data-continued") === "true",
        renderHTML: (attrs) => (attrs.continued ? { "data-continued": "true" } : {}),
      },
    };
  },
});

/* Keeps every "continued" list numbered from the end of the list before it. */
export const OrderedListNumbering = Extension.create({
  name: "orderedListNumbering",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("orderedListNumbering"),
        appendTransaction(transactions, _old, state) {
          if (!transactions.some((t) => t.docChanged)) return null;
          let tr = null;
          let prev = null; // { start, count } of the previous top-level numbered list
          state.doc.descendants((node, pos, parent) => {
            if (node.type.name !== "orderedList") return true;
            if (parent && parent.type.name === "listItem") return false; // nested lists restart on their own
            const current = node.attrs.start ?? 1;
            const start = node.attrs.continued && prev ? prev.start + prev.count : current;
            if (start !== current) {
              tr = tr || state.tr;
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, start });
            }
            prev = { start, count: node.childCount };
            return false;
          });
          return tr;
        },
      }),
    ];
  },
});

/* Backspace the way Word does it. */
export const RelayListKeys = Extension.create({
  name: "relayListKeys",
  priority: 1100, // run before TipTap's own list Backspace handling
  addCommands() {
    return {
      toggleBulletList: () => ({ editor }) => toggleSmartList(editor, "bulletList"),
      toggleOrderedList: () => ({ editor }) => toggleSmartList(editor, "orderedList"),
      toggleTaskList: () => ({ editor }) => toggleSmartList(editor, "taskList"),
    };
  },
  addInputRules() {
    return [
      new InputRule({
        find: /^\s*([-*])\s$/,
        handler: ({ state, range, match }) => {
          const { $from } = state.selection;
          let liDepth = null;
          for (let d = $from.depth; d > 0; d--) {
            if ($from.node(d).type.name === "listItem") {
              liDepth = d;
              break;
            }
          }
          if (liDepth === null) return null;
          const blockIndex = $from.index(liDepth);
          if (blockIndex === 0) return null;

          const blockDepth = liDepth + 1;
          const blockNode = $from.node(blockDepth);
          const blockPos = $from.before(blockDepth);
          const blockEnd = blockPos + blockNode.nodeSize;

          const textWithoutTrigger = blockNode.textContent.slice(match[0].length);
          const p = state.schema.nodes.paragraph.create(
            null,
            textWithoutTrigger ? state.schema.text(textWithoutTrigger) : null
          );
          const subItem = state.schema.nodes.listItem.create(null, p);
          const subList = state.schema.nodes.bulletList.create(null, subItem);

          state.tr.replaceWith(blockPos, blockEnd, subList);
          state.tr.setSelection(TextSelection.near(state.tr.doc.resolve(blockPos + 2)));
        },
      }),
      new InputRule({
        find: /^\s*(\d+)\.\s$/,
        handler: ({ state, range, match }) => {
          const { $from } = state.selection;
          let liDepth = null;
          for (let d = $from.depth; d > 0; d--) {
            if ($from.node(d).type.name === "listItem") {
              liDepth = d;
              break;
            }
          }
          if (liDepth === null) return null;
          const blockIndex = $from.index(liDepth);
          if (blockIndex === 0) return null;

          const blockDepth = liDepth + 1;
          const blockNode = $from.node(blockDepth);
          const blockPos = $from.before(blockDepth);
          const blockEnd = blockPos + blockNode.nodeSize;

          const startNum = parseInt(match[1], 10) || 1;
          const textWithoutTrigger = blockNode.textContent.slice(match[0].length);
          const p = state.schema.nodes.paragraph.create(
            null,
            textWithoutTrigger ? state.schema.text(textWithoutTrigger) : null
          );
          const subItem = state.schema.nodes.listItem.create(null, p);
          const subList = state.schema.nodes.orderedList.create({ start: startNum }, subItem);

          state.tr.replaceWith(blockPos, blockEnd, subList);
          state.tr.setSelection(TextSelection.near(state.tr.doc.resolve(blockPos + 2)));
        },
      }),
    ];
  },
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { state, view } = editor;
        const sel = state.selection;
        if (!sel.empty) return false;
        const { $from } = sel;
        const liDepth = $from.depth - 1;
        if (liDepth < 2) return false;
        const li = $from.node(liDepth);
        if (li.type.name !== "listItem") return false;

        // If cursor is at the end of a heading inside a list item,
        // create a new list item with a normal paragraph instead of duplicating the heading.
        if ($from.parent.type.name === "heading" && $from.parentOffset === $from.parent.content.size) {
          const liPos = $from.before(liDepth);
          const afterLi = liPos + li.nodeSize;
          const p = state.schema.nodes.paragraph.create();
          const newLi = li.type.create(null, p);
          const tr = state.tr.insert(afterLi, newLi);
          tr.setSelection(TextSelection.near(tr.doc.resolve(afterLi + 1)));
          tr.setStoredMarks([]);
          view.dispatch(tr.scrollIntoView());
          return true;
        }

        // If cursor is at the end of a bold line inside a list item,
        // split into a new item and clear bold so the next line is normal text.
        if ($from.parentOffset === $from.parent.content.size && $from.parent.content.size > 0) {
          const hasBold =
            $from.marks().some((m) => m.type.name === "bold") ||
            (state.storedMarks && state.storedMarks.some((m) => m.type.name === "bold"));
          if (hasBold) {
            if (editor.commands.splitListItem("listItem")) {
              view.dispatch(view.state.tr.setStoredMarks([]));
              return true;
            }
          }
        }

        return false;
      },
      Backspace: ({ editor }) => {
        const { state, view } = editor;
        const sel = state.selection;
        if (!sel.empty) return false;
        const { $from } = sel;
        if ($from.parentOffset !== 0 || !$from.parent.isTextblock) return false;

        const liDepth = $from.depth - 1;
        if (liDepth < 2) return false;
        const li = $from.node(liDepth);
        if (li.type.name !== "listItem") return false;
        const listDepth = liDepth - 1;
        const list = $from.node(listDepth);
        const liIndex = $from.index(listDepth);
        const blockIndex = $from.index(liDepth);

        // A) Cursor at the start of a numbered line (not the first one):
        //    drop its number and keep the text indented under the item above.
        if (list.type.name === "orderedList" && blockIndex === 0 && liIndex > 0) {
          const prevLi = list.child(liIndex - 1);
          const liPos = $from.before(liDepth);
          const prevPos = liPos - prevLi.nodeSize;

          // Convert any heading nodes in the dropped line to regular paragraphs
          // so body content indented under a heading isn't stuck as a heading.
          const convertedChildren = [];
          li.content.forEach((child) => {
            if (child.type.name === "heading") {
              convertedChildren.push(state.schema.nodes.paragraph.create(null, child.content));
            } else {
              convertedChildren.push(child);
            }
          });
          const newContent = Fragment.from(convertedChildren);
          const merged = prevLi.copy(prevLi.content.append(newContent));
          const tr = state.tr.replaceWith(prevPos, liPos + li.nodeSize, merged);
          const newCursorPos = prevPos + 1 + prevLi.content.size + 1;
          tr.setSelection(TextSelection.near(tr.doc.resolve(newCursorPos)));
          tr.setStoredMarks([]);
          view.dispatch(tr.scrollIntoView());
          return true;
        }

        // B) Cursor on an empty indented line with no number: move it out to the margin.
        //    Items below it keep going, and numbering continues after the gap.
        if (blockIndex > 0 && $from.parent.content.size === 0 && blockIndex === li.childCount - 1) {
          const listPos = $from.before(listDepth);
          const newLi = li.copy(li.content.cut(0, li.content.size - $from.parent.nodeSize));
          const items = [];
          list.forEach((child) => items.push(child));
          const before = items.slice(0, liIndex).concat(newLi);
          const after = items.slice(liIndex + 1);

          const beforeList = list.type.create(list.attrs, before);

          // If the list is the last thing and there is already an empty line under it
          // (the editor keeps one at the end of the page), use that line instead of adding another.
          const container = $from.node(listDepth - 1);
          const next = container.maybeChild($from.index(listDepth - 1) + 1);
          if (!after.length && next && next.type.name === "paragraph" && next.content.size === 0) {
            const tr = state.tr.replaceWith(listPos, listPos + list.nodeSize, beforeList);
            tr.setSelection(TextSelection.create(tr.doc, listPos + beforeList.nodeSize + 1));
            view.dispatch(tr.scrollIntoView());
            return true;
          }

          const nodes = [beforeList, state.schema.nodes.paragraph.create()];
          if (after.length) {
            const attrs =
              list.type.name === "orderedList"
                ? { ...list.attrs, start: (list.attrs.start ?? 1) + before.length, continued: true }
                : list.attrs;
            nodes.push(list.type.create(attrs, after));
          }
          const tr = state.tr.replaceWith(listPos, listPos + list.nodeSize, Fragment.from(nodes));
          tr.setSelection(TextSelection.create(tr.doc, listPos + nodes[0].nodeSize + 1));
          view.dispatch(tr.scrollIntoView());
          return true;
        }

        return false;
      },
    };
  },
});

/* ---------- helpers for the toolbar ---------- */
function findOrderedList($from) {
  let d = $from.depth;
  while (d > 0 && $from.node(d).type.name !== "orderedList") d--;
  return d;
}

export function getOrderedListInfo(editor) {
  const { $from } = editor.state.selection;
  const d = findOrderedList($from);
  if (d === 0) return { inList: false };
  const node = $from.node(d);
  const nested = d > 1 && $from.node(d - 1).type.name === "listItem";
  const pos = $from.before(d);
  let prev = null;
  editor.state.doc.descendants((n, p, parent) => {
    if (p >= pos) return false;
    if (n.type.name === "orderedList" && !(parent && parent.type.name === "listItem")) {
      prev = n;
      return false;
    }
    return true;
  });
  return {
    inList: true,
    start: node.attrs.start ?? 1,
    continued: !!node.attrs.continued,
    canContinue: !!prev && !nested,
  };
}

/* mode: "restart" | "continue" | "start" (with value) */
export function setOrderedListNumbering(editor, mode, value) {
  const { state } = editor;
  const { $from } = state.selection;
  const d = findOrderedList($from);
  if (d === 0) return false;
  const node = $from.node(d);
  const attrs = { ...node.attrs };
  if (mode === "restart") { attrs.start = 1; attrs.continued = false; }
  else if (mode === "start") { attrs.start = Math.max(1, Math.floor(Number(value)) || 1); attrs.continued = false; }
  else if (mode === "continue") { attrs.continued = true; }
  else return false;
  editor.view.dispatch(state.tr.setNodeMarkup($from.before(d), undefined, attrs));
  editor.commands.focus();
  return true;
}

/* Smart list toggle: nests lists under items/indented blocks instead of destroying the parent list */
export function toggleSmartList(editor, targetListType) {
  const { state, view } = editor;
  const { selection } = state;
  const { $from } = selection;

  const itemTypeName = targetListType === "taskList" ? "taskItem" : "listItem";
  const itemType = state.schema.nodes[itemTypeName];
  const listType = state.schema.nodes[targetListType];
  if (!itemType || !listType) return false;

  // 1. Find the nearest list item (listItem or taskItem) enclosing $from
  let liDepth = null;
  for (let d = $from.depth; d > 0; d--) {
    const name = $from.node(d).type.name;
    if (name === "listItem" || name === "taskItem") {
      liDepth = d;
      break;
    }
  }

  // If not inside any list item at all, fallback to native toggle
  if (liDepth === null) {
    return editor.commands.toggleList(targetListType, itemTypeName);
  }

  // 2. Find if the selection is directly inside targetListType
  let targetListDepth = null;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name === targetListType) {
      targetListDepth = d;
      break;
    }
  }

  // If we are ALREADY inside this target list type, toggle it off (lift)
  if (targetListDepth !== null) {
    return editor.commands.liftListItem(itemTypeName);
  }

  const li = $from.node(liDepth);
  const blockIndex = $from.index(liDepth);
  const listDepth = liDepth - 1;
  const list = $from.node(listDepth);
  const liIndex = $from.index(listDepth);

  // 3. Scenario A: Cursor is on a secondary block inside a listItem (blockIndex > 0)
  // e.g. 1. Heading
  //         [cursor here on indented paragraph]
  // Wrap this block into the target list
  if (blockIndex > 0) {
    const blockDepth = liDepth + 1;
    const blockNode = $from.node(blockDepth);
    const blockPos = $from.before(blockDepth);
    const blockEnd = blockPos + blockNode.nodeSize;

    const subItem = itemType.create(null, blockNode);
    const subList = listType.create(null, subItem);

    const tr = state.tr.replaceWith(blockPos, blockEnd, subList);
    tr.setSelection(TextSelection.near(tr.doc.resolve(blockPos + 2)));
    view.dispatch(tr.scrollIntoView());
    return true;
  }

  // 4. Scenario B: Cursor is on a list item after item 0 (liIndex > 0)
  // e.g. 1. Heading
  //      2. [cursor here]
  // Nest this item under the previous item
  if (liIndex > 0 && list.type.name !== targetListType) {
    const prevLi = list.child(liIndex - 1);
    const liPos = $from.before(liDepth);
    const prevPos = liPos - prevLi.nodeSize;

    const subItem = itemType.create(null, li.content);
    const subList = listType.create(null, subItem);

    const merged = prevLi.copy(prevLi.content.append(Fragment.from(subList)));
    const tr = state.tr.replaceWith(prevPos, liPos + li.nodeSize, merged);
    const newCursor = prevPos + prevLi.nodeSize + 2;
    tr.setSelection(TextSelection.near(tr.doc.resolve(newCursor)));
    view.dispatch(tr.scrollIntoView());
    return true;
  }

  // 5. Scenario C: Cursor is on item 0 (liIndex === 0, blockIndex === 0)
  // Fallback to native toggle to change top-level list type
  return editor.commands.toggleList(targetListType, itemTypeName);
}
