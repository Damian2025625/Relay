"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import CharacterCount from "@tiptap/extension-character-count";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle, Color, FontFamily, FontSize, LineHeight } from "@tiptap/extension-text-style";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import { Blockquote } from "@tiptap/extension-blockquote";
import { ListItem } from "@tiptap/extension-list";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Extension, InputRule } from "@tiptap/core";
import { RelayOrderedList, OrderedListNumbering, RelayListKeys, toggleSmartList } from "./relay-list-behavior";
import ListNumberingMenu from "./ListNumberingMenu";
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough, Highlighter,
  List, ListOrdered, CheckSquare, Code, Quote, Link2, Minus, Undo2, Redo2,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Table as TableIcon, RemoveFormatting, Calendar, Palette, Paintbrush, Trash2, ChevronDown,
  Info, AlertTriangle, AlertOctagon, AlertCircle, MessageSquare, SeparatorHorizontal, CircleDollarSign,
  ExternalLink,
} from "lucide-react";

/* ---------- Callout / Quote Types ---------- */
export const QUOTE_TYPES = [
  { id: "quote", label: "Quote", Icon: Quote, color: "#2563eb", desc: "Citations & quotes" },
  { id: "note", label: "Note", Icon: Info, color: "#0284c7", desc: "Informational note" },
  { id: "important", label: "Important", Icon: AlertOctagon, color: "#7c3aed", desc: "Key highlight" },
  { id: "warning", label: "Warning", Icon: AlertTriangle, color: "#d97706", desc: "Cautionary advice" },
  { id: "critical", label: "Critical", Icon: AlertCircle, color: "#dc2626", desc: "High priority alert" },
];

export const RelayBlockquote = Blockquote.extend({
  addAttributes() {
    return {
      calloutType: {
        default: "quote",
        parseHTML: (element) => element.getAttribute("data-callout") || "quote",
        renderHTML: (attributes) => ({
          "data-callout": attributes.calloutType || "quote",
        }),
      },
    };
  },
});

export function applyCalloutType(editor, type = "quote") {
  if (!editor) return;
  if (editor.isActive("blockquote", { calloutType: type })) {
    editor.chain().focus().lift("blockquote").run();
  } else if (editor.isActive("blockquote")) {
    editor.chain().focus().updateAttributes("blockquote", { calloutType: type }).run();
  } else {
    editor.chain().focus().wrapIn("blockquote", { calloutType: type }).run();
  }
}

/* ---------- List Item Extension (Word-style: numbers & bullets match text font, size, & color) ---------- */
export const RelayListItem = ListItem.extend({
  content: "(paragraph | heading) block*",
  addAttributes() {
    return {
      ...this.parent?.(),
      color: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-color") || element.style.color || null,
        renderHTML: (attributes) => {
          if (!attributes.color) return {};
          return { "data-color": attributes.color };
        },
      },
      fontSize: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-font-size") || element.style.fontSize || null,
        renderHTML: (attributes) => {
          if (!attributes.fontSize) return {};
          return { "data-font-size": attributes.fontSize };
        },
      },
      fontFamily: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-font-family") || element.style.fontFamily || null,
        renderHTML: (attributes) => {
          if (!attributes.fontFamily) return {};
          return { "data-font-family": attributes.fontFamily };
        },
      },
      fontWeight: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-font-weight") || element.style.fontWeight || null,
        renderHTML: (attributes) => {
          if (!attributes.fontWeight) return {};
          return { "data-font-weight": attributes.fontWeight };
        },
      },
      headingLevel: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-heading-level") || null,
        renderHTML: (attributes) => {
          if (!attributes.headingLevel) return {};
          return { "data-heading-level": attributes.headingLevel };
        },
      },
    };
  },
  renderHTML({ node, HTMLAttributes }) {
    const styleParts = [];
    if (node.attrs.color) styleParts.push(`color: ${node.attrs.color};`);
    if (node.attrs.fontFamily) styleParts.push(`font-family: ${node.attrs.fontFamily};`);

    const style = styleParts.join(" ");
    return [
      "li",
      {
        ...HTMLAttributes,
        ...(node.attrs.fontWeight ? { "data-font-weight": node.attrs.fontWeight } : {}),
        ...(node.attrs.fontSize ? { "data-font-size": node.attrs.fontSize } : {}),
        ...(style ? { style } : {}),
      },
      0,
    ];
  },
});

export const ListMarkerSyncExtension = Extension.create({
  name: "listMarkerSync",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("listMarkerSync"),
        appendTransaction(transactions, oldState, newState) {
          const docChanged = transactions.some((tr) => tr.docChanged);
          if (!docChanged) return null;

          let tr = null;
          newState.doc.descendants((node, pos) => {
            if (node.type.name === "listItem") {
              const firstBlock = node.firstChild;
              let headingLevel = null;
              let defaultFontSize = null;
              let defaultFontWeight = null;

              if (firstBlock && firstBlock.type.name === "heading") {
                headingLevel = String(firstBlock.attrs.level || 1);
                if (headingLevel === "1") {
                  defaultFontSize = "22px";
                  defaultFontWeight = "700";
                } else if (headingLevel === "2") {
                  defaultFontSize = "17px";
                  defaultFontWeight = "700";
                } else {
                  defaultFontSize = "14.5px";
                  defaultFontWeight = "600";
                }
              }

              let firstText = null;
              firstBlock?.descendants((child) => {
                if (child.isText && !firstText) {
                  firstText = child;
                  return false;
                }
              });

              let color = null;
              let fontSize = defaultFontSize;
              let fontFamily = null;
              let fontWeight = defaultFontWeight;

              if (firstText) {
                firstText.marks.forEach((mark) => {
                  if (mark.type.name === "bold") fontWeight = "700";
                  if (mark.type.name === "textStyle") {
                    if (mark.attrs.color) color = mark.attrs.color;
                    if (mark.attrs.fontSize) fontSize = mark.attrs.fontSize;
                    if (mark.attrs.fontFamily) fontFamily = mark.attrs.fontFamily;
                  }
                });
              } else if (!firstBlock || firstBlock.textContent.length === 0) {
                // If it's a new empty item, don't automatically mark it bold
                fontWeight = defaultFontWeight;
              }

              if (
                node.attrs.color !== color ||
                node.attrs.fontSize !== fontSize ||
                node.attrs.fontFamily !== fontFamily ||
                node.attrs.fontWeight !== fontWeight ||
                node.attrs.headingLevel !== headingLevel
              ) {
                if (!tr) tr = newState.tr;
                tr.setNodeMarkup(pos, null, {
                  ...node.attrs,
                  color,
                  fontSize,
                  fontFamily,
                  fontWeight,
                  headingLevel,
                });
              }
            }
          });

          return tr;
        },
      }),
    ];
  },
});

/* ---------- Table Cell / Header Extensions with Background Color ---------- */
export const RelayTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-background-color") || element.style.backgroundColor || null,
        renderHTML: (attributes) => {
          if (!attributes.backgroundColor) return {};
          return {
            "data-background-color": attributes.backgroundColor,
            style: `background-color: ${attributes.backgroundColor};`,
          };
        },
      },
      borderColor: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-border-color") || null,
        renderHTML: (attributes) => {
          if (!attributes.borderColor) return {};
          return {
            "data-border-color": attributes.borderColor,
            style: `border-color: ${attributes.borderColor};`,
          };
        },
      },
      borderWidth: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-border-width") || null,
        renderHTML: (attributes) => {
          if (!attributes.borderWidth) return {};
          return {
            "data-border-width": attributes.borderWidth,
            style: `border-width: ${attributes.borderWidth}px;`,
          };
        },
      },
    };
  },
});

export const RelayTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-background-color") || element.style.backgroundColor || null,
        renderHTML: (attributes) => {
          if (!attributes.backgroundColor) return {};
          return {
            "data-background-color": attributes.backgroundColor,
            style: `background-color: ${attributes.backgroundColor};`,
          };
        },
      },
      borderColor: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-border-color") || null,
        renderHTML: (attributes) => {
          if (!attributes.borderColor) return {};
          return {
            "data-border-color": attributes.borderColor,
            style: `border-color: ${attributes.borderColor};`,
          };
        },
      },
      borderWidth: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-border-width") || null,
        renderHTML: (attributes) => {
          if (!attributes.borderWidth) return {};
          return {
            "data-border-width": attributes.borderWidth,
            style: `border-width: ${attributes.borderWidth}px;`,
          };
        },
      },
    };
  },
});

export const TABLE_CELL_COLORS = [
  { label: "Default", color: null, bg: "transparent" },
  { label: "White", color: "#ffffff", bg: "#ffffff" },
  { label: "Black", color: "#0a0a0a", bg: "#0a0a0a" },
  { label: "Light Gray", color: "rgba(100, 116, 139, 0.14)", bg: "#94a3b8" },
  { label: "Blue", color: "rgba(59, 130, 246, 0.18)", bg: "#3b82f6" },
  { label: "Cyan", color: "rgba(6, 182, 212, 0.18)", bg: "#06b6d4" },
  { label: "Green", color: "rgba(34, 197, 94, 0.18)", bg: "#22c55e" },
  { label: "Yellow", color: "rgba(234, 179, 8, 0.22)", bg: "#eab308" },
  { label: "Orange", color: "rgba(249, 115, 22, 0.18)", bg: "#f97316" },
  { label: "Red", color: "rgba(239, 68, 68, 0.18)", bg: "#ef4444" },
  { label: "Purple", color: "rgba(168, 85, 247, 0.18)", bg: "#a855f7" },
  { label: "Pink", color: "rgba(236, 72, 153, 0.18)", bg: "#ec4899" },
];

export function setCellColor(editor, color) {
  if (!editor) return;
  editor.chain().focus().setCellAttribute("backgroundColor", color || null).run();
}

export function setTableRowColor(editor, color) {
  if (!editor) return;
  const { state, dispatch } = editor.view;
  const { selection } = state;
  let tr = state.tr;
  
  let rowPos = null;
  let rowNode = null;
  state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (node.type.name === "tableRow") {
      rowPos = pos;
      rowNode = node;
      return false;
    }
  });

  if (rowNode && rowPos !== null) {
    let offset = 1;
    rowNode.forEach((cell) => {
      const cellPos = rowPos + offset;
      tr = tr.setNodeMarkup(cellPos, null, {
        ...cell.attrs,
        backgroundColor: color || null,
      });
      offset += cell.nodeSize;
    });
    dispatch(tr);
    return true;
  }
  return false;
}

export function setTableColumnColor(editor, color) {
  if (!editor) return;
  const { state, dispatch } = editor.view;
  const { selection } = state;
  let tr = state.tr;
  
  let tablePos = null;
  let tableNode = null;
  let currentCellPos = null;
  
  state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (node.type.name === "table") {
      tablePos = pos;
      tableNode = node;
    }
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      currentCellPos = pos;
    }
  });

  if (!tableNode || tablePos === null || currentCellPos === null) return false;

  let colIndex = 0;
  let rowPos = tablePos + 1;
  tableNode.forEach((row) => {
    let offset = 1;
    row.forEach((cell, idx) => {
      const pos = rowPos + offset;
      if (pos === currentCellPos) {
        colIndex = idx;
      }
      offset += cell.nodeSize;
    });
    rowPos += row.nodeSize;
  });

  let rPos = tablePos + 1;
  tableNode.forEach((row) => {
    let offset = 1;
    row.forEach((cell, idx) => {
      if (idx === colIndex) {
        const cPos = rPos + offset;
        tr = tr.setNodeMarkup(cPos, null, {
          ...cell.attrs,
          backgroundColor: color || null,
        });
      }
      offset += cell.nodeSize;
    });
    rPos += row.nodeSize;
  });

  dispatch(tr);
  return true;
}

/* ---------- Border Color Palette & Helpers ---------- */
export const TABLE_BORDER_COLORS = [
  { label: "Default", color: null, swatch: "transparent" },
  { label: "White", color: "#ffffff", swatch: "#ffffff" },
  { label: "Black", color: "#0a0a0a", swatch: "#0a0a0a" },
  { label: "Gray", color: "#94a3b8", swatch: "#94a3b8" },
  { label: "Blue", color: "#3b82f6", swatch: "#3b82f6" },
  { label: "Cyan", color: "#06b6d4", swatch: "#06b6d4" },
  { label: "Green", color: "#22c55e", swatch: "#22c55e" },
  { label: "Yellow", color: "#eab308", swatch: "#eab308" },
  { label: "Orange", color: "#f97316", swatch: "#f97316" },
  { label: "Red", color: "#ef4444", swatch: "#ef4444" },
  { label: "Purple", color: "#a855f7", swatch: "#a855f7" },
  { label: "Pink", color: "#ec4899", swatch: "#ec4899" },
];

export function setCellBorderColor(editor, color) {
  if (!editor) return;
  editor.chain().focus().setCellAttribute("borderColor", color || null).run();
}

export function setTableRowBorderColor(editor, color) {
  if (!editor) return;
  const { state, dispatch } = editor.view;
  const { selection } = state;
  let tr = state.tr;

  let rowPos = null;
  let rowNode = null;
  state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (node.type.name === "tableRow") {
      rowPos = pos;
      rowNode = node;
      return false;
    }
  });

  if (rowNode && rowPos !== null) {
    let offset = 1;
    rowNode.forEach((cell) => {
      const cellPos = rowPos + offset;
      tr = tr.setNodeMarkup(cellPos, null, {
        ...cell.attrs,
        borderColor: color || null,
      });
      offset += cell.nodeSize;
    });
    dispatch(tr);
    return true;
  }
  return false;
}

export function setTableColumnBorderColor(editor, color) {
  if (!editor) return;
  const { state, dispatch } = editor.view;
  const { selection } = state;
  let tr = state.tr;

  let tablePos = null;
  let tableNode = null;
  let currentCellPos = null;

  state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (node.type.name === "table") {
      tablePos = pos;
      tableNode = node;
    }
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      currentCellPos = pos;
    }
  });

  if (!tableNode || tablePos === null || currentCellPos === null) return false;

  let colIndex = 0;
  let rowPos = tablePos + 1;
  tableNode.forEach((row) => {
    let offset = 1;
    row.forEach((cell, idx) => {
      const pos = rowPos + offset;
      if (pos === currentCellPos) {
        colIndex = idx;
      }
      offset += cell.nodeSize;
    });
    rowPos += row.nodeSize;
  });

  let rPos = tablePos + 1;
  tableNode.forEach((row) => {
    let offset = 1;
    row.forEach((cell, idx) => {
      if (idx === colIndex) {
        const cPos = rPos + offset;
        tr = tr.setNodeMarkup(cPos, null, {
          ...cell.attrs,
          borderColor: color || null,
        });
      }
      offset += cell.nodeSize;
    });
    rPos += row.nodeSize;
  });

  dispatch(tr);
  return true;
}

/* ---------- Border Width Presets & Helpers ---------- */
export const BORDER_WIDTHS = [
  { label: "None", value: "0" },
  { label: "Thin", value: "1" },
  { label: "Medium", value: "2" },
  { label: "Thick", value: "3" },
  { label: "Extra Thick", value: "4" },
];

export function setCellBorderWidth(editor, width) {
  if (!editor) return;
  editor.chain().focus().setCellAttribute("borderWidth", width || null).run();
}

export function setTableRowBorderWidth(editor, width) {
  if (!editor) return;
  const { state, dispatch } = editor.view;
  const { selection } = state;
  let tr = state.tr;

  let rowPos = null;
  let rowNode = null;
  state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (node.type.name === "tableRow") {
      rowPos = pos;
      rowNode = node;
      return false;
    }
  });

  if (rowNode && rowPos !== null) {
    let offset = 1;
    rowNode.forEach((cell) => {
      const cellPos = rowPos + offset;
      tr = tr.setNodeMarkup(cellPos, null, {
        ...cell.attrs,
        borderWidth: width || null,
      });
      offset += cell.nodeSize;
    });
    dispatch(tr);
    return true;
  }
  return false;
}

export function setTableColumnBorderWidth(editor, width) {
  if (!editor) return;
  const { state, dispatch } = editor.view;
  const { selection } = state;
  let tr = state.tr;

  let tablePos = null;
  let tableNode = null;
  let currentCellPos = null;

  state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (node.type.name === "table") {
      tablePos = pos;
      tableNode = node;
    }
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      currentCellPos = pos;
    }
  });

  if (!tableNode || tablePos === null || currentCellPos === null) return false;

  let colIndex = 0;
  let rowPos = tablePos + 1;
  tableNode.forEach((row) => {
    let offset = 1;
    row.forEach((cell, idx) => {
      const pos = rowPos + offset;
      if (pos === currentCellPos) {
        colIndex = idx;
      }
      offset += cell.nodeSize;
    });
    rowPos += row.nodeSize;
  });

  let rPos = tablePos + 1;
  tableNode.forEach((row) => {
    let offset = 1;
    row.forEach((cell, idx) => {
      if (idx === colIndex) {
        const cPos = rPos + offset;
        tr = tr.setNodeMarkup(cPos, null, {
          ...cell.attrs,
          borderWidth: width || null,
        });
      }
      offset += cell.nodeSize;
    });
    rPos += row.nodeSize;
  });

  dispatch(tr);
  return true;
}

/* ---------- Currency & Number Formatting ---------- */
export const CURRENCY_SYMBOLS = [
  { symbol: "₦", name: "Naira", code: "NGN", sub: "Nigeria" },
  { symbol: "$", name: "Dollar", code: "USD", sub: "US / Global" },
  { symbol: "€", name: "Euro", code: "EUR", sub: "Eurozone" },
  { symbol: "£", name: "Pound", code: "GBP", sub: "UK" },
  { symbol: "¥", name: "Yen", code: "JPY", sub: "Japan / China" },
  { symbol: "₹", name: "Rupee", code: "INR", sub: "India" },
  { symbol: "₵", name: "Cedi", code: "GHS", sub: "Ghana" },
  { symbol: "₩", name: "Won", code: "KRW", sub: "Korea" },
  { symbol: "₿", name: "Bitcoin", code: "BTC", sub: "Crypto" },
  { symbol: "%", name: "Percent", code: "PCT", sub: "Ratio" },
];

export function formatSingleNumber(str, currencyPrefix = null) {
  if (!str) return str;
  return str.replace(/([₦$€£¥₹₵₩₨₿]?-?\d[\d,]*)(?:\.(\d+))?/g, (match, intWithPrefix, decimals) => {
    const prefixMatch = intWithPrefix.match(/^[^\d-]*/);
    const existingPrefix = prefixMatch ? prefixMatch[0] : "";
    const isNegative = intWithPrefix.includes("-");
    const digitsOnly = intWithPrefix.replace(/[^\d]/g, "");
    if (!digitsOnly) return match;
    const formattedDigits = digitsOnly.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const prefix = currencyPrefix !== null ? currencyPrefix : existingPrefix;
    const sign = isNegative ? "-" : "";
    return prefix + sign + formattedDigits + (decimals !== undefined ? "." + decimals : "");
  });
}

export function stripNumberCommas(str) {
  if (!str) return str;
  return str.replace(/(\d+),(\d+)/g, "$1$2");
}

export function formatTwoDecimals(str, currencyPrefix = null) {
  if (!str) return str;
  return str.replace(/([₦$€£¥₹₵₩₨₿]?-?\d[\d,]*)(?:\.(\d+))?/g, (match, intPart, decPart) => {
    const withCommas = formatSingleNumber(intPart, currencyPrefix);
    if (decPart === undefined) return withCommas + ".00";
    if (decPart.length === 1) return withCommas + "." + decPart + "0";
    return withCommas + "." + decPart.slice(0, 2);
  });
}

export function applyNumberFormat(editor, formatter, currency = null) {
  if (!editor) return false;
  const { state, dispatch } = editor.view;
  const { selection } = state;

  // 1. Text selection active
  if (!selection.empty) {
    const text = state.doc.textBetween(selection.from, selection.to, " ");
    const formatted = formatter(text, currency);
    editor.chain().focus().insertContent(formatted).run();
    return true;
  }

  // 2. Inside a table cell
  let cellPos = null;
  let cellNode = null;
  state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      cellPos = pos;
      cellNode = node;
    }
  });

  if (cellNode && cellPos !== null) {
    const cellText = cellNode.textContent;
    const formatted = formatter(cellText, currency);
    if (formatted !== cellText) {
      const from = cellPos + 1;
      const to = cellPos + cellNode.nodeSize - 1;
      editor.chain().focus().command(({ tr }) => {
        tr.replaceWith(from, to, editor.schema.nodes.paragraph.create(null, editor.schema.text(formatted)));
        return true;
      }).run();
      return true;
    }
  }

  // 3. Adjacent number around cursor
  const $from = selection.$from;
  const textBefore = $from.parent.textBetween(0, $from.parentOffset, null, "\ufffc");
  const textAfter = $from.parent.textBetween($from.parentOffset, $from.parent.content.size, null, "\ufffc");
  const matchBefore = textBefore.match(/([₦$€£¥₹₵₩₨₿]?-?\d[\d,]*(\.\d+)?)$/);
  const matchAfter = textAfter.match(/^([\d,]*(\.\d+)?)/);

  if (matchBefore) {
    const fullNum = matchBefore[0] + (matchAfter ? matchAfter[0] : "");
    const from = $from.pos - matchBefore[0].length;
    const to = $from.pos + (matchAfter ? matchAfter[0].length : 0);
    const formatted = formatter(fullNum, currency);
    editor.chain().focus().insertContentAt({ from, to }, formatted).run();
    return true;
  }

  // 4. Default: insert currency symbol if provided
  if (currency) {
    editor.chain().focus().insertContent(currency).run();
    return true;
  }

  return false;
}

export function formatTableColumn(editor, formatter, currency = null) {
  if (!editor) return false;
  const { state, dispatch } = editor.view;
  const { selection } = state;
  let tr = state.tr;

  let tablePos = null;
  let tableNode = null;
  let currentCellPos = null;

  state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (node.type.name === "table") {
      tablePos = pos;
      tableNode = node;
    }
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      currentCellPos = pos;
    }
  });

  if (!tableNode || tablePos === null || currentCellPos === null) return false;

  let colIndex = 0;
  let rowPos = tablePos + 1;
  tableNode.forEach((row) => {
    let offset = 1;
    row.forEach((cell, idx) => {
      const pos = rowPos + offset;
      if (pos === currentCellPos) {
        colIndex = idx;
      }
      offset += cell.nodeSize;
    });
    rowPos += row.nodeSize;
  });

  const cellsToUpdate = [];
  let rPos = tablePos + 1;
  tableNode.forEach((row) => {
    let offset = 1;
    row.forEach((cell, cIdx) => {
      if (cIdx === colIndex) {
        const cPos = rPos + offset;
        const text = cell.textContent;
        const formatted = formatter(text, currency);
        if (formatted !== text && text.trim().length > 0) {
          cellsToUpdate.push({
            from: cPos + 1,
            to: cPos + cell.nodeSize - 1,
            text: formatted,
          });
        }
      }
      offset += cell.nodeSize;
    });
    rPos += row.nodeSize;
  });

  if (cellsToUpdate.length === 0) return false;

  for (let i = cellsToUpdate.length - 1; i >= 0; i--) {
    const u = cellsToUpdate[i];
    const pNode = editor.schema.nodes.paragraph.create(null, editor.schema.text(u.text));
    tr = tr.replaceWith(u.from, u.to, pNode);
  }

  dispatch(tr);
  return true;
}

export const AutoNumberFormatter = Extension.create({
  name: "autoNumberFormatter",
  addInputRules() {
    return [
      new InputRule({
        find: /(?:^|\s)([₦$€£¥₹₵₩₨₿]?-?\d{4,}(?:\.\d+)?)\s$/,
        handler: ({ state, range, match }) => {
          const raw = match[1];
          if (!raw || raw.includes(",")) return;
          const formatted = formatSingleNumber(raw);
          if (formatted === raw) return;
          const fullMatch = match[0];
          const rawIdx = fullMatch.indexOf(raw);
          const start = range.from + rawIdx;
          const end = range.to;
          state.tr.insertText(formatted + " ", start, end);
        },
      }),
    ];
  },
});

/* ---------- Extensions (shared by the editor and the read-only preview) ---------- */
export function buildExtensions({ placeholder = "Start typing...", readonly = false } = {}) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: false,
      underline: false,
      blockquote: false,
      listItem: false,
      orderedList: false,
    }),
    RelayListItem,
    RelayOrderedList,
    OrderedListNumbering,
    RelayBlockquote,
    Underline,
    // FIX: multicolor must be true, otherwise every highlight colour in the picker is ignored
    Highlight.configure({ multicolor: true }),
    Link.configure({
      openOnClick: readonly,
      autolink: true,
      HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
    }),
    Placeholder.configure({ placeholder }),
    CharacterCount,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    // FIX: font size and line height are their own extensions in v3. Without FontSize the size was silently dropped.
    TextStyle,
    Color,
    FontFamily,
    FontSize,
    LineHeight,
    TaskList,
    TaskItem.configure({ nested: true }),
    Table.configure({ resizable: !readonly }),
    TableRow,
    RelayTableHeader,
    RelayTableCell,
    ...(!readonly ? [AutoNumberFormatter, ListMarkerSyncExtension, RelayListKeys] : []),
  ];
}

/* The slash menu should only open for "/" at the start of a line or after a space,
   so typing "and/or" or a web address no longer pops it open. */
export function slashQuery(textBefore) {
  const m = /(^|\s)\/(\w*)$/.exec(textBefore);
  return m ? m[2] : null;
}

/* ---------- Toolbar button (shared design) ---------- */
function TbBtn({ onClick, active, disabled, title, children, className = "" }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()} /* keeps the text selection while you click */
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${
        disabled
          ? "opacity-30 cursor-not-allowed"
          : active
          ? "bg-brand/10 text-brand"
          : "text-muted hover:bg-surface hover:text-ink"
      } ${className}`}
    >
      {children}
    </button>
  );
}

/* ---------- Dropdown wrapper (fixed portal to prevent clipping in horizontal scrollbars) ---------- */
function Dropdown({ open, onClose, align = "left", children, className = "" }) {
  const containerRef = useRef(null);
  const [coords, setCoords] = useState(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      // clicks on any dropdown trigger or panel are handled by their own buttons
      if (!e.target.closest?.("[data-dd]") && !containerRef.current?.contains(e.target)) {
        onClose();
      }
    };
    const update = () => {
      if (!containerRef.current) return;
      const trigger = containerRef.current.parentElement;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const ddWidth = containerRef.current.offsetWidth || 220;

      let left = align === "right" ? rect.right - ddWidth : rect.left;
      if (left + ddWidth > window.innerWidth - 8) {
        left = window.innerWidth - ddWidth - 8;
      }
      if (left < 8) {
        left = 8;
      }

      let top = rect.bottom + 6;
      const ddHeight = containerRef.current.offsetHeight || 200;
      if (top + ddHeight > window.innerHeight - 8 && rect.top > ddHeight + 8) {
        top = rect.top - ddHeight - 6;
      }

      setCoords({ top, left });
    };

    update();
    document.addEventListener("mousedown", handler);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      document.removeEventListener("mousedown", handler);
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open, onClose, align]);

  if (!open) return null;

  return (
    <div
      ref={containerRef}
      style={coords ? { top: `${coords.top}px`, left: `${coords.left}px` } : { visibility: "hidden" }}
      className={`fixed z-[9999] ${className}`}
    >
      {children}
    </div>
  );
}

/* ---------- Link Helpers & Popover ---------- */
export function normalizeUrl(url) {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|mailto:|tel:|sms:|ftp:\/\/|\/|#)/i.test(trimmed)) {
    return trimmed;
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return `mailto:${trimmed}`;
  }
  return `https://${trimmed}`;
}

export function getLinkInfo(editor) {
  if (!editor) return { inLink: false, text: "", href: "", from: 0, to: 0 };
  const { state } = editor;
  const { selection } = state;
  const { from, to, empty } = selection;

  if (editor.isActive("link")) {
    const href = editor.getAttributes("link").href || "";
    if (!empty) {
      return { inLink: true, text: state.doc.textBetween(from, to, " "), href, from, to };
    }
    const $pos = state.selection.$from;
    const linkMark = $pos.marks().find((m) => m.type.name === "link");
    if (linkMark) {
      let start = $pos.pos;
      let end = $pos.pos;
      while (start > $pos.start() && linkMark.isInSet(state.doc.resolve(start - 1).marks())) {
        start--;
      }
      while (end < $pos.end() && linkMark.isInSet(state.doc.resolve(end).marks())) {
        end++;
      }
      return {
        inLink: true,
        text: state.doc.textBetween(start, end, " "),
        href: linkMark.attrs.href || href,
        from: start,
        to: end,
      };
    }
    return { inLink: true, text: "", href, from, to };
  }

  const text = !empty ? state.doc.textBetween(from, to, " ") : "";
  return { inLink: false, text, href: "", from, to };
}

export function applyLink(editor, { text, url, range }) {
  if (!editor) return;
  const normalized = normalizeUrl(url);

  // If no URL provided, remove the link
  if (!normalized) {
    if (range && range.from !== range.to) {
      editor.chain().focus().setTextSelection(range).extendMarkRange("link").unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    }
    return;
  }

  const displayText = (text || "").trim() || normalized;

  // Case 1: We had a selection or link range
  if (range && range.from !== range.to) {
    const originalText = editor.state.doc.textBetween(range.from, range.to, " ");
    if (displayText !== originalText) {
      editor
        .chain()
        .focus()
        .insertContentAt(range, {
          type: "text",
          text: displayText,
          marks: [{ type: "link", attrs: { href: normalized } }],
        })
        .run();
    } else {
      editor
        .chain()
        .focus()
        .setTextSelection(range)
        .extendMarkRange("link")
        .setLink({ href: normalized })
        .run();
    }
    return;
  }

  // Case 2: Cursor collapsed inside an existing link mark
  if (editor.isActive("link")) {
    editor.chain().focus().extendMarkRange("link").setLink({ href: normalized }).run();
    return;
  }

  // Case 3: No selection at all, insert new linked text at cursor
  editor
    .chain()
    .focus()
    .insertContent({
      type: "text",
      text: displayText,
      marks: [{ type: "link", attrs: { href: normalized } }],
    })
    .run();
}

function LinkPopover({ editor, open, onClose }) {
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [range, setRange] = useState(null);
  const textInputRef = useRef(null);
  const urlInputRef = useRef(null);

  useEffect(() => {
    if (!open || !editor) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      const info = getLinkInfo(editor);
      setText(info.text || "");
      setUrl(info.href || "");
      setRange({ from: info.from, to: info.to });

      setTimeout(() => {
        if (info.text) {
          urlInputRef.current?.focus();
          urlInputRef.current?.select();
        } else {
          textInputRef.current?.focus();
        }
      }, 50);
    })();
    return () => { cancelled = true; };
  }, [open, editor]);

  if (!open || !editor) return null;

  const isEditing = editor.isActive("link");

  const handleSave = (e) => {
    e?.preventDefault();
    applyLink(editor, { text, url, range });
    onClose();
  };

  const handleRemove = (e) => {
    e?.preventDefault();
    if (range && range.from !== range.to) {
      editor.chain().focus().setTextSelection(range).extendMarkRange("link").unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    }
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleSave(e);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      className="w-80 rounded-xl border border-line bg-card p-3.5 shadow-2xl space-y-2.5"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
          {isEditing ? "Edit Link" : "Insert Link"}
        </span>
        {isEditing && url && (
          <a
            href={normalizeUrl(url)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-[11px] text-brand hover:underline font-medium"
            title="Open link in new tab"
          >
            <span>Open</span>
            <ExternalLink size={11} />
          </a>
        )}
      </div>

      <div className="space-y-1">
        <label className="block text-[11px] font-medium text-muted">
          Text to display
        </label>
        <input
          ref={textInputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="e.g. Contact, Documentation, Website"
          className="w-full rounded-lg border border-line bg-surface/50 px-2.5 py-1.5 text-[12px] text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>

      <div className="space-y-1">
        <label className="block text-[11px] font-medium text-muted">
          Link URL
        </label>
        <input
          ref={urlInputRef}
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="e.g. example.com, /contact, or email"
          className="w-full rounded-lg border border-line bg-surface/50 px-2.5 py-1.5 text-[12px] text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>

      <div className="flex items-center justify-between pt-1">
        {isEditing ? (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleRemove}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-danger hover:bg-danger/10 transition-colors"
          >
            <Trash2 size={12} />
            <span>Remove</span>
          </button>
        ) : (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-[11px] font-medium text-muted hover:bg-surface hover:text-ink transition-colors"
          >
            Cancel
          </button>
        )}

        <div className="flex items-center gap-1.5 ml-auto">
          {isEditing && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onClose}
              className="rounded-lg px-2.5 py-1 text-[11px] font-medium text-muted hover:bg-surface hover:text-ink transition-colors"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleSave}
            className="rounded-lg bg-brand px-3 py-1 text-[11px] font-semibold text-white shadow-sm hover:bg-brand/90 transition-colors"
          >
            {isEditing ? "Save" : "Apply"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Link Bubble (shown when cursor is inside a link) ---------- */
function LinkBubble({ editor, onEdit }) {
  const [pos, setPos] = useState(null);
  const [href, setHref] = useState("");
  const bubbleRef = useRef(null);

  useEffect(() => {
    if (!editor) return;
    const update = () => {
      if (!editor.isActive("link")) {
        setPos(null);
        return;
      }
      const linkAttrs = editor.getAttributes("link");
      if (!linkAttrs.href) { setPos(null); return; }
      setHref(linkAttrs.href);

      const { view } = editor;
      const { from } = view.state.selection;
      const coords = view.coordsAtPos(from);
      const editorRect = view.dom.closest(".relative")?.getBoundingClientRect();
      if (!editorRect) { setPos(null); return; }
      setPos({
        top: coords.bottom - editorRect.top + 6,
        left: Math.max(0, Math.min(coords.left - editorRect.left, editorRect.width - 320)),
      });
    };
    const hide = () => setPos(null);
    editor.on("selectionUpdate", update);
    editor.on("blur", hide);
    return () => {
      editor.off("selectionUpdate", update);
      editor.off("blur", hide);
    };
  }, [editor]);

  if (!pos || !href) return null;

  const displayHref = href.length > 45 ? href.slice(0, 42) + "…" : href;

  return (
    <div
      ref={bubbleRef}
      style={{ top: pos.top, left: pos.left }}
      className="absolute z-50 flex items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1.5 shadow-xl"
      onMouseDown={(e) => e.preventDefault()}
    >
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="max-w-[200px] truncate text-[11px] text-brand hover:underline"
        title={href}
      >
        {displayHref}
      </a>
      <span className="h-3.5 w-px bg-line" />
      <button
        type="button"
        onClick={() => window.open(href, "_blank", "noopener,noreferrer")}
        className="flex items-center gap-0.5 text-[11px] text-muted hover:text-ink transition-colors"
        title="Open link"
      >
        <ExternalLink size={11} />
      </button>
      <button
        type="button"
        onClick={() => { setPos(null); onEdit(); }}
        className="text-[11px] font-medium text-muted hover:text-ink transition-colors"
        title="Edit link"
      >
        Edit
      </button>
      <button
        type="button"
        onClick={() => { editor.chain().focus().extendMarkRange("link").unsetLink().run(); setPos(null); }}
        className="text-[11px] font-medium text-danger hover:text-danger/80 transition-colors"
        title="Remove link"
      >
        <Trash2 size={11} />
      </button>
    </div>
  );
}

/* ---------- Options ---------- */
const FONT_SIZES = [10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32, 40, 48];
const FONTS = [
  { label: "Default", value: "" },
  { label: "Arial", value: "Arial, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Times New Roman", value: "'Times New Roman', serif" },
  { label: "Courier New", value: "'Courier New', monospace" },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Inter", value: "'Inter Variable', sans-serif" },
];
const COLORS = [
  "#0a0a0a", "#374151", "#6b7280", "#9ca3af", "#d1d5db",
  "#dc2626", "#ea580c", "#d97706", "#ca8a04", "#65a30d",
  "#16a34a", "#0d9488", "#0891b2", "#2563eb", "#4f46e5",
  "#7c3aed", "#c026d3", "#db2777", "#e11d48", "#ffffff",
];
const HIGHLIGHT_COLORS = [
  "#fef08a", "#fed7aa", "#fdba74", "#bbf7d0", "#a5f3fc",
  "#bfdbfe", "#c4b5fd", "#f5d0fe", "#fecdd3", "transparent",
];

/* ---------- Slash menu items ---------- */
const SLASH_ITEMS = [
  { id: "h1", label: "Heading 1", desc: "Large section heading", icon: "H1", keywords: "heading title h1",
    run: (ed) => ed.chain().focus().toggleHeading({ level: 1 }).run() },
  { id: "h2", label: "Heading 2", desc: "Medium section heading", icon: "H2", keywords: "heading subtitle h2",
    run: (ed) => ed.chain().focus().toggleHeading({ level: 2 }).run() },
  { id: "h3", label: "Heading 3", desc: "Small section heading", icon: "H3", keywords: "heading sub h3",
    run: (ed) => ed.chain().focus().toggleHeading({ level: 3 }).run() },
  { id: "bullet", label: "Bullet List", desc: "Unordered list", icon: "•", keywords: "list bullet unordered",
    run: (ed) => toggleSmartList(ed, "bulletList") },
  { id: "number", label: "Numbered List", desc: "Ordered list", icon: "1.", keywords: "list number ordered",
    run: (ed) => toggleSmartList(ed, "orderedList") },
  { id: "todo", label: "To-do List", desc: "Checkbox task item", icon: "☑", keywords: "todo task checkbox check",
    run: (ed) => toggleSmartList(ed, "taskList") },
  { id: "quote", label: "Quote", desc: "Citations & quotes", icon: <Quote size={14} className="text-blue-600" />, keywords: "quote citation",
    run: (ed) => applyCalloutType(ed, "quote") },
  { id: "note", label: "Note", desc: "Helpful information", icon: <Info size={14} className="text-sky-600" />, keywords: "note info callout comment",
    run: (ed) => applyCalloutType(ed, "note") },
  { id: "important", label: "Important", desc: "Key takeaway", icon: <AlertOctagon size={14} className="text-purple-600" />, keywords: "important key highlight",
    run: (ed) => applyCalloutType(ed, "important") },
  { id: "warning", label: "Warning", desc: "Cautionary advice", icon: <AlertTriangle size={14} className="text-amber-600" />, keywords: "warning caution alert",
    run: (ed) => applyCalloutType(ed, "warning") },
  { id: "critical", label: "Critical", desc: "High priority alert", icon: <AlertCircle size={14} className="text-red-600" />, keywords: "critical error danger blocker",
    run: (ed) => applyCalloutType(ed, "critical") },
  { id: "code", label: "Code Block", desc: "Monospace code snippet", icon: "‹›", keywords: "code monospace snippet",
    run: (ed) => ed.chain().focus().toggleCodeBlock().run() },
  { id: "table", label: "Table", desc: "Insert a 3×3 table", icon: "▦", keywords: "table grid data",
    run: (ed) => ed.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { id: "hr", label: "Divider", desc: "Horizontal rule", icon: "–", keywords: "divider rule separator line",
    run: (ed) => ed.chain().focus().setHorizontalRule().run() },
  { id: "date", label: "Date", desc: "Insert today's date", icon: <Calendar size={14} />, keywords: "date today calendar time",
    run: (ed) => ed.chain().focus().insertContent(new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })).run() },
  { id: "naira", label: "Naira (₦)", desc: "Insert Nigerian Naira symbol", icon: "₦", keywords: "naira ngn money currency nigeria",
    run: (ed) => applyNumberFormat(ed, formatSingleNumber, "₦") },
  { id: "dollar", label: "Dollar ($)", desc: "Insert US Dollar symbol", icon: "$", keywords: "dollar usd money currency",
    run: (ed) => applyNumberFormat(ed, formatSingleNumber, "$") },
  { id: "euro", label: "Euro (€)", desc: "Insert Euro symbol", icon: "€", keywords: "euro eur money currency",
    run: (ed) => applyNumberFormat(ed, formatSingleNumber, "€") },
  { id: "pound", label: "Pound (£)", desc: "Insert British Pound symbol", icon: "£", keywords: "pound gbp money currency uk",
    run: (ed) => applyNumberFormat(ed, formatSingleNumber, "£") },
  { id: "format-number", label: "Format with Commas", desc: "Format number with comma separators (1,000,000)", icon: "1,234", keywords: "comma format number currency thousand million separator",
    run: (ed) => applyNumberFormat(ed, formatSingleNumber) },
];

/* ---------- Slash menu component ---------- */
function SlashMenu({ editor, onClose }) {
  const [query, setQuery] = useState("");
  const [idx, setIdx] = useState(0);
  const menuRef = useRef(null);

  const filtered = SLASH_ITEMS.filter((item) => {
    const q = query.toLowerCase();
    return item.label.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q) || item.keywords.includes(q);
  });

  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const run = (item) => {
    if (!item || !editor) return;
    const { $from } = editor.state.selection;
    const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
    const slashIdx = textBefore.lastIndexOf("/");
    const chain = editor.chain().focus();
    if (slashIdx >= 0) {
      const from = $from.pos - (textBefore.length - slashIdx);
      chain.deleteRange({ from, to: $from.pos });
    }
    chain.run();
    item.run(editor);
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => (i + 1) % Math.max(filtered.length, 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => (i - 1 + filtered.length) % Math.max(filtered.length, 1)); }
    else if (e.key === "Enter") { e.preventDefault(); run(filtered[idx]); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); editor.commands.focus(); }
  };

  const [pos, setPos] = useState({ top: 0, left: 0 });
  useEffect(() => {
    if (!editor) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      const { view } = editor;
      const { $from } = view.state.selection;
      const coords = view.coordsAtPos($from.pos);
      const parent = view.dom.closest(".relative") || document.body;
      const parentRect = parent.getBoundingClientRect();
      const maxLeft = Math.max(4, (parentRect.width || window.innerWidth) - 272);
      const left = Math.max(4, Math.min(coords.left - parentRect.left, maxLeft));
      setPos({ top: coords.bottom - parentRect.top + 4, left });
    })();
    return () => { cancelled = true; };
  }, [editor]);

  return (
    <div ref={menuRef} style={{ top: pos.top, left: pos.left }} onKeyDown={handleKeyDown}
      className="absolute z-50 w-64 max-h-72 overflow-y-auto rounded-xl border border-line bg-card p-1 shadow-2xl">
      <input autoFocus value={query} onChange={(e) => { setQuery(e.target.value); setIdx(0); }}
        placeholder="Filter blocks..."
        className="mb-1 w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] text-ink placeholder:text-faint focus:border-brand focus:outline-none" />
      {filtered.length === 0 && <p className="px-3 py-2 text-[12px] text-muted">No matching blocks</p>}
      {filtered.map((item, i) => (
        <button key={item.id} onMouseDown={(e) => { e.preventDefault(); run(item); }} onMouseEnter={() => setIdx(i)}
          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${i === idx ? "bg-surface text-ink" : "text-muted hover:bg-surface hover:text-ink"}`}>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-surface text-[12px] font-semibold text-ink">{item.icon}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-ink">{item.label}</p>
            <p className="truncate text-[10px] text-muted">{item.desc}</p>
          </div>
        </button>
      ))}
    </div>
  );
}

/* ---------- Editor List & Marker Styles (ensures numbers and bullets always render) ---------- */
const EDITOR_LIST_STYLES = `
  .tiptap-editor ol, .ProseMirror ol {
    list-style-type: decimal !important;
    list-style-position: outside !important;
    padding-left: 2rem !important;
    margin: 0.5rem 0 !important;
  }
  .tiptap-editor ul:not([data-type="taskList"]), .ProseMirror ul:not([data-type="taskList"]) {
    list-style-type: disc !important;
    list-style-position: outside !important;
    padding-left: 2rem !important;
    margin: 0.5rem 0 !important;
  }
  .tiptap-editor ol > li, .ProseMirror ol > li {
    display: list-item !important;
    list-style-type: decimal !important;
    margin: 0.2rem 0 !important;
    padding-left: 0.25rem !important;
  }
  .tiptap-editor ul:not([data-type="taskList"]) > li, .ProseMirror ul:not([data-type="taskList"]) > li {
    display: list-item !important;
    list-style-type: disc !important;
    margin: 0.2rem 0 !important;
    padding-left: 0.25rem !important;
  }
  .tiptap-editor ol ol, .ProseMirror ol ol {
    list-style-type: lower-alpha !important;
  }
  .tiptap-editor ul ul, .ProseMirror ul ul {
    list-style-type: circle !important;
  }
  .tiptap-editor ol > li::marker, .ProseMirror ol > li::marker,
  .tiptap-editor ul:not([data-type="taskList"]) > li::marker, .ProseMirror ul:not([data-type="taskList"]) > li::marker {
    color: currentColor !important;
    font-weight: 600 !important;
  }
`;

/* ---------- Main Editor ---------- */
export default function RelayEditor({
  content = "",
  onChange,
  placeholder = "Start typing...",
  editable = true,
  autofocus = false,
  className = "",
  showToolbar = true,
  showWordCount = true,
  editorRef: externalEditorRef,
}) {
  const [slashOpen, setSlashOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState(null); // "font" | "size" | "color" | "hl" | "lh" | "date" | "t-color" | "t-border" | null
  const [tableColorTarget, setTableColorTarget] = useState("cell"); // "cell" | "row" | "col"
  const [tableBorderTarget, setTableBorderTarget] = useState("cell"); // "cell" | "row" | "col"
  const [borderWidthTarget, setBorderWidthTarget] = useState("cell"); // "cell" | "row" | "col"
  const [tableNumberTarget, setTableNumberTarget] = useState("cell"); // "cell" | "col"

  const scrollRef = useRef(null);
  const [pillPos, setPillPos] = useState(null);

  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  const setLinkRef = useRef(() => {});
  const extensions = useMemo(() => buildExtensions({ placeholder }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const recentEmittedRef = useRef([content]);

  const editor = useEditor({
    editable,
    autofocus,
    extensions,
    content,
    // FIX: in TipTap v3 the toolbar only re-renders if you ask it to. Without this the size box,
    // font box, bold/italic highlights and undo state never update when you move the cursor.
    shouldRerenderOnTransaction: true,
    immediatelyRender: false,
    onUpdate: ({ editor: e }) => {
      const html = e.getHTML();
      recentEmittedRef.current = [html, ...recentEmittedRef.current].slice(0, 5);
      onChangeRef.current?.(html);
      const { $from } = e.state.selection;
      const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
      setSlashOpen(slashQuery(textBefore) !== null);
    },
    editorProps: {
      attributes: { class: "tiptap-editor is-editable focus:outline-none", spellcheck: "true" },
      handleKeyDown: (_view, e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          setLinkRef.current();
          return true;
        }
        return false;
      },
      handleClick: (view, pos, event) => {
        if ((event.metaKey || event.ctrlKey) && event.target.closest("a[href]")) {
          event.preventDefault();
          const href = event.target.closest("a[href]").getAttribute("href");
          if (href) window.open(href, "_blank", "noopener,noreferrer");
          return true;
        }
        return false;
      },
    },
  });

  // Keep the editor in sync when the parent changes `content` (template, teammate update, load)
useEffect(() => {
  if (!editor) return;
  if (recentEmittedRef.current.includes(content)) return; // our own echo
  const current = editor.isEmpty ? "" : editor.getHTML();
  if (content === current || (content === "" && editor.isEmpty)) return;

  const { from, to } = editor.state.selection; // keep the cursor where it was
  recentEmittedRef.current = [content, ...recentEmittedRef.current].slice(0, 5);
  editor.commands.setContent(content, { emitUpdate: false });
  const max = editor.state.doc.content.size;
  editor.commands.setTextSelection({ from: Math.min(from, max), to: Math.min(to, max) });
}, [editor, content]);

  useEffect(() => { if (editor) editor.setEditable(editable); }, [editor, editable]);

  // Expose the live Tiptap editor instance to the parent (used e.g. to read the current selection)
  useEffect(() => {
    if (editor && externalEditorRef) externalEditorRef.current = editor;
  }, [editor, externalEditorRef]);

  const closeMenu = useCallback(() => setOpenMenu(null), []);
  const toggle = (name) => setOpenMenu((m) => (m === name ? null : name));

  const setLink = useCallback(() => {
    setOpenMenu((m) => (m === "link" ? null : "link"));
  }, []);
  useEffect(() => { setLinkRef.current = setLink; }, [setLink]);

  const clearFormatting = useCallback(() => {
    if (!editor) return;
    // unsetAllMarks removes the text-style mark too (size, font, colour, line height)
    editor.chain().focus().clearNodes().unsetAllMarks().run();
  }, [editor]);

  const insertDate = useCallback((format) => {
    if (!editor) return;
    const now = new Date();
    let text;
    if (format === "short") text = now.toLocaleDateString();
    else if (format === "long") text = now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    else if (format === "time") text = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    else if (format === "iso") text = now.toISOString().split("T")[0];
    else text = now.toLocaleDateString();
    editor.chain().focus().insertContent(text).run();
    setOpenMenu(null);
  }, [editor]);

  const applyFontSize = useCallback((px) => {
    if (!editor) return;
    if (editor.state.selection.empty) {
      const { $from } = editor.state.selection;
      if ($from.parent.isTextblock && $from.parent.textContent.length > 0) {
        const chain = editor.chain().focus().setTextSelection({ from: $from.start(), to: $from.end() });
        if (px === null) chain.unsetFontSize().run();
        else chain.setFontSize(`${px}px`).run();
        setOpenMenu(null);
        return;
      }
    }
    if (px === null) editor.chain().focus().unsetFontSize().run();
    else editor.chain().focus().setFontSize(`${px}px`).run();
    setOpenMenu(null);
  }, [editor]);

  // Work out where the floating table pill should sit: just above the table the cursor is in
  // (or just below it when the table is at the very top of the page).
  const updatePill = useCallback(() => {
    const box = scrollRef.current;
    if (!editor || !box || !editable || !editor.isActive("table")) {
      setPillPos((p) => (p === null ? p : null));
      return;
    }
    const { $from } = editor.state.selection;
    let depth = $from.depth;
    while (depth > 0 && $from.node(depth).type.name !== "table") depth--;
    const dom = depth > 0 ? editor.view.nodeDOM($from.before(depth)) : null;
    if (!dom || !dom.getBoundingClientRect) {
      setPillPos((p) => (p === null ? p : null));
      return;
    }
    const b = box.getBoundingClientRect();
    const r = dom.getBoundingClientRect();
    const tableTop = r.top - b.top + box.scrollTop;
    const tableBottom = r.bottom - b.top + box.scrollTop;
    const top = Math.round(tableTop - 46 >= 4 ? tableTop - 46 : tableBottom + 8);
    const maxLeft = Math.max(8, (b.width || window.innerWidth) - 340);
    const left = Math.round(Math.max(8, Math.min(r.left - b.left, maxLeft)));
    setPillPos((p) => (p && p.top === top && p.left === left ? p : { top, left }));
  }, [editor, editable]);

  // runs after every render, which now happens on every cursor move and edit
  useLayoutEffect(() => { updatePill(); });
  useEffect(() => {
    window.addEventListener("resize", updatePill);
    return () => window.removeEventListener("resize", updatePill);
  }, [updatePill]);

  if (!editor) return null;

  // Read straight from the editor on every render (the editor now re-renders on selection changes)
  const ts = editor.getAttributes("textStyle");
  const currentFontSize = (ts.fontSize || "").replace("px", "") || "16";
  const currentFontFamily = ts.fontFamily || "";
  const currentColor = ts.color || "#0a0a0a";
  const currentLineHeight = ts.lineHeight || "";

  const words = editor.storage.characterCount.words();
  const chars = editor.storage.characterCount.characters();

  return (
    <div className={`relative flex flex-col ${className}`}>
      <style dangerouslySetInnerHTML={{ __html: EDITOR_LIST_STYLES }} />
      {showToolbar && editable && (
        <div className="flex flex-nowrap md:flex-wrap items-center gap-0.5 border-b border-line px-2 py-1.5 overflow-x-auto no-scrollbar shrink-0">
          <TbBtn onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} title="Undo (Ctrl+Z)">
            <Undo2 size={14} />
          </TbBtn>
          <TbBtn onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} title="Redo (Ctrl+Shift+Z)">
            <Redo2 size={14} />
          </TbBtn>

          <span className="mx-1 h-4 w-px bg-line shrink-0" />

          {/* Font family */}
          <div className="relative shrink-0" data-dd>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggle("font")}
              className="flex h-7 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-ink transition-colors hover:bg-surface"
              title="Font family"
            >
              <span className="max-w-[70px] truncate">{currentFontFamily ? currentFontFamily.split(",")[0].replace(/'/g, "") : "Default"}</span>
            </button>
            <Dropdown open={openMenu === "font"} onClose={closeMenu} className="w-44">
              <div className="rounded-xl border border-line bg-card p-1 shadow-xl">
                {FONTS.map((f) => (
                  <button
                    key={f.label}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (editor.state.selection.empty) {
                        const { $from } = editor.state.selection;
                        if ($from.parent.isTextblock && $from.parent.textContent.length > 0) {
                          const c = editor.chain().focus().setTextSelection({ from: $from.start(), to: $from.end() });
                          if (f.value) c.setFontFamily(f.value).run();
                          else c.unsetFontFamily().run();
                          setOpenMenu(null);
                          return;
                        }
                      }
                      const c = editor.chain().focus();
                      if (f.value) c.setFontFamily(f.value).run();
                      else c.unsetFontFamily().run();
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-[12px] transition-colors hover:bg-surface ${
                      currentFontFamily === f.value ? "font-semibold text-brand" : "text-ink"
                    }`}
                    style={{ fontFamily: f.value || undefined }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </Dropdown>
          </div>

          {/* Font size */}
          <div className="relative shrink-0" data-dd>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggle("size")}
              className="flex h-7 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-ink transition-colors hover:bg-surface"
              title="Font size"
            >
              <span className="w-6 text-right">{currentFontSize}</span>
            </button>
            <Dropdown open={openMenu === "size"} onClose={closeMenu} className="w-24">
              <div className="max-h-64 overflow-y-auto rounded-xl border border-line bg-card p-1 shadow-xl">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFontSize(null)}
                  className="flex w-full items-center rounded-lg px-2.5 py-1 text-left text-[12px] text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  Default
                </button>
                {FONT_SIZES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyFontSize(s)}
                    className={`flex w-full items-center rounded-lg px-2.5 py-1 text-left text-[12px] transition-colors hover:bg-surface ${
                      String(currentFontSize) === String(s) ? "font-semibold text-brand" : "text-ink"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </Dropdown>
          </div>

          <span className="mx-1 h-4 w-px bg-line shrink-0" />

          <TbBtn onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive("bold")} title="Bold (Ctrl+B)">
            <Bold size={14} />
          </TbBtn>
          <TbBtn onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive("italic")} title="Italic (Ctrl+I)">
            <Italic size={14} />
          </TbBtn>
          <TbBtn onClick={() => editor.chain().focus().toggleUnderline().run()} active={editor.isActive("underline")} title="Underline (Ctrl+U)">
            <UnderlineIcon size={14} />
          </TbBtn>
          <TbBtn onClick={() => editor.chain().focus().toggleStrike().run()} active={editor.isActive("strike")} title="Strikethrough (Ctrl+Shift+S)">
            <Strikethrough size={14} />
          </TbBtn>

          {/* Text color */}
          <div className="relative shrink-0" data-dd>
            <TbBtn onClick={() => toggle("color")} active={openMenu === "color"} title="Text color">
              <span className="flex flex-col items-center leading-none">
                <Palette size={13} />
                <span className="mt-0.5 h-1 w-3 rounded-sm" style={{ backgroundColor: currentColor }} />
              </span>
            </TbBtn>
            <Dropdown open={openMenu === "color"} onClose={closeMenu} className="w-48">
              <div className="rounded-xl border border-line bg-card p-2 shadow-xl">
                <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Text Color</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (editor.state.selection.empty) {
                          const { $from } = editor.state.selection;
                          if ($from.parent.isTextblock && $from.parent.textContent.length > 0) {
                            editor.chain().focus().setTextSelection({ from: $from.start(), to: $from.end() }).setColor(c).run();
                            setOpenMenu(null);
                            return;
                          }
                        }
                        editor.chain().focus().setColor(c).run();
                        setOpenMenu(null);
                      }}
                      className={`h-7 w-7 rounded-md border transition-transform hover:scale-110 ${
                        currentColor === c ? "border-brand ring-2 ring-brand/30" : "border-line"
                      }`}
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (editor.state.selection.empty) {
                      const { $from } = editor.state.selection;
                      if ($from.parent.isTextblock && $from.parent.textContent.length > 0) {
                        editor.chain().focus().setTextSelection({ from: $from.start(), to: $from.end() }).unsetColor().run();
                        setOpenMenu(null);
                        return;
                      }
                    }
                    editor.chain().focus().unsetColor().run();
                    setOpenMenu(null);
                  }}
                  className="mt-2 w-full rounded-lg border border-line py-1.5 text-[11px] font-medium text-muted hover:bg-surface hover:text-ink"
                >
                  Reset to default
                </button>
              </div>
            </Dropdown>
          </div>

          {/* Highlight color */}
          <div className="relative shrink-0" data-dd>
            <TbBtn onClick={() => toggle("hl")} active={openMenu === "hl" || editor.isActive("highlight")} title="Highlight color">
              <span className="flex flex-col items-center leading-none">
                <Highlighter size={13} />
                <span className="mt-0.5 h-1 w-3 rounded-sm bg-amber-400" />
              </span>
            </TbBtn>
            <Dropdown open={openMenu === "hl"} onClose={closeMenu} className="w-48">
              <div className="rounded-xl border border-line bg-card p-2 shadow-xl">
                <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Highlight</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {HIGHLIGHT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (c === "transparent") editor.chain().focus().unsetHighlight().run();
                        else editor.chain().focus().setHighlight({ color: c }).run();
                        setOpenMenu(null);
                      }}
                      className="h-7 w-7 rounded-md border border-line transition-transform hover:scale-110"
                      style={{ backgroundColor: c === "transparent" ? "transparent" : c, backgroundImage: c === "transparent" ? "linear-gradient(45deg, #ccc 25%, transparent 25%, transparent 75%, #ccc 75%)" : undefined }}
                      title={c === "transparent" ? "Remove highlight" : c}
                    />
                  ))}
                </div>
              </div>
            </Dropdown>
          </div>

          <span className="mx-1 h-4 w-px bg-line shrink-0" />

          {[1, 2, 3].map((lvl) => (
            <TbBtn key={lvl} onClick={() => editor.chain().focus().toggleHeading({ level: lvl }).run()}
              active={editor.isActive("heading", { level: lvl })} title={`Heading ${lvl}`} className="text-[11px] font-bold">
              H{lvl}
            </TbBtn>
          ))}

          <span className="mx-1 h-4 w-px bg-line shrink-0" />

          <TbBtn onClick={() => toggleSmartList(editor, "bulletList")} active={editor.isActive("bulletList")} title="Bullet list">
            <List size={14} />
          </TbBtn>
          <TbBtn onClick={() => toggleSmartList(editor, "orderedList")} active={editor.isActive("orderedList")} title="Numbered list">
            <ListOrdered size={14} />
          </TbBtn>
          <ListNumberingMenu editor={editor} />
          <TbBtn onClick={() => toggleSmartList(editor, "taskList")} active={editor.isActive("taskList")} title="To-do checklist">
            <CheckSquare size={14} />
          </TbBtn>

          <span className="mx-1 h-4 w-px bg-line shrink-0" />

          {/* Line height */}
          <div className="relative shrink-0" data-dd>
            <TbBtn onClick={() => toggle("lh")} active={openMenu === "lh"} title="Line height">
              <span className="text-[11px] font-bold leading-none">↕</span>
            </TbBtn>
            <Dropdown open={openMenu === "lh"} onClose={closeMenu} className="w-28">
              <div className="rounded-xl border border-line bg-card p-1 shadow-xl">
                {[1, 1.15, 1.5, 2, 2.5, 3].map((lh) => (
                  <button
                    key={lh}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { editor.chain().focus().setLineHeight(String(lh)).run(); setOpenMenu(null); }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] transition-colors hover:bg-surface ${
                      currentLineHeight === String(lh) ? "font-semibold text-brand" : "text-ink"
                    }`}
                  >
                    <span>{lh}</span>
                    <span className="flex flex-col gap-0.5">
                      {[0, 1, 2].map((i) => <span key={i} className="block h-px w-5 bg-current opacity-40" />)}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => { editor.chain().focus().unsetLineHeight().run(); setOpenMenu(null); }}
                  className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-[12px] text-muted hover:bg-surface hover:text-ink"
                >
                  Reset
                </button>
              </div>
            </Dropdown>
          </div>

          <span className="mx-1 h-4 w-px bg-line shrink-0" />

          {/* Quote / Callout dropdown */}
          <div className="relative shrink-0" data-dd>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggle("quote")}
              className={`flex h-7 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium transition-colors ${
                editor.isActive("blockquote") ? "bg-brand/10 text-brand" : "text-muted hover:bg-surface hover:text-ink"
              }`}
              title="Quote & Callouts"
            >
              <Quote size={14} />
              <ChevronDown size={10} />
            </button>
            <Dropdown open={openMenu === "quote"} onClose={closeMenu} className="w-52">
              <div className="rounded-xl border border-line bg-card p-1 shadow-xl">
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Quote & Callouts</p>
                {QUOTE_TYPES.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      applyCalloutType(editor, q.id);
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] transition-colors hover:bg-surface ${
                      editor.isActive("blockquote", { calloutType: q.id }) ? "font-semibold text-brand" : "text-ink"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <q.Icon size={14} style={{ color: q.color }} />
                      <span>{q.label}</span>
                    </span>
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: q.color }} />
                  </button>
                ))}
              </div>
            </Dropdown>
          </div>
          <TbBtn onClick={() => editor.chain().focus().toggleCodeBlock().run()} active={editor.isActive("codeBlock")} title="Code block">
            <Code size={14} />
          </TbBtn>
          <TbBtn onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Divider">
            <Minus size={14} />
          </TbBtn>
          <TbBtn onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} active={editor.isActive("table")} title="Insert table">
            <TableIcon size={14} />
          </TbBtn>

          {/* Link button & popover */}
          <div className="relative shrink-0" data-dd>
            <TbBtn onClick={setLink} active={editor.isActive("link") || openMenu === "link"} title="Link (Ctrl+K)">
              <Link2 size={14} />
            </TbBtn>
            <Dropdown open={openMenu === "link"} onClose={closeMenu} align="right" className="w-80">
              <LinkPopover editor={editor} open={openMenu === "link"} onClose={closeMenu} />
            </Dropdown>
          </div>

          <span className="mx-1 h-4 w-px bg-line shrink-0" />

          <TbBtn onClick={() => editor.chain().focus().setTextAlign("left").run()} active={editor.isActive({ textAlign: "left" })} title="Align left"><AlignLeft size={14} /></TbBtn>
          <TbBtn onClick={() => editor.chain().focus().setTextAlign("center").run()} active={editor.isActive({ textAlign: "center" })} title="Align center"><AlignCenter size={14} /></TbBtn>
          <TbBtn onClick={() => editor.chain().focus().setTextAlign("right").run()} active={editor.isActive({ textAlign: "right" })} title="Align right"><AlignRight size={14} /></TbBtn>
          <TbBtn onClick={() => editor.chain().focus().setTextAlign("justify").run()} active={editor.isActive({ textAlign: "justify" })} title="Justify"><AlignJustify size={14} /></TbBtn>

          <span className="mx-1 h-4 w-px bg-line shrink-0" />

          {/* Date insert */}
          <div className="relative shrink-0" data-dd>
            <TbBtn onClick={() => toggle("date")} active={openMenu === "date"} title="Insert date">
              <Calendar size={14} />
            </TbBtn>
            <Dropdown open={openMenu === "date"} onClose={closeMenu} className="w-44">
              <div className="rounded-xl border border-line bg-card p-1 shadow-xl">
                <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Insert Date</p>
                {[
                  { label: new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" }), fmt: "long" },
                  { label: new Date().toLocaleDateString(), fmt: "short" },
                  { label: `ISO date (${new Date().toISOString().split("T")[0]})`, fmt: "iso" },
                  { label: new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }), fmt: "time" },
                ].map((d) => (
                  <button key={d.fmt} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insertDate(d.fmt)}
                    className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface">
                    {d.label}
                  </button>
                ))}
              </div>
            </Dropdown>
          </div>

          {/* Currency & Number Format */}
          <div className="relative shrink-0" data-dd>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggle("currency")}
              className={`flex h-7 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium transition-colors ${
                openMenu === "currency" ? "bg-brand/10 text-brand" : "text-muted hover:bg-surface hover:text-ink"
              }`}
              title="Currency symbols & number formatting"
            >
              <CircleDollarSign size={14} />
              <ChevronDown size={10} />
            </button>
            <Dropdown open={openMenu === "currency"} onClose={closeMenu} className="w-64">
              <div className="rounded-xl border border-line bg-card p-2.5 shadow-2xl">
                <p className="mb-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Currency Symbols</p>
                <div className="grid grid-cols-5 gap-1.5 mb-2.5">
                  {CURRENCY_SYMBOLS.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      title={`${c.name} (${c.sub})`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        applyNumberFormat(editor, formatSingleNumber, c.symbol);
                        setOpenMenu(null);
                      }}
                      className="flex flex-col items-center justify-center rounded-lg border border-line py-1.5 transition-colors hover:border-brand hover:bg-brand/5 hover:text-brand"
                    >
                      <span className="text-[13px] font-bold text-ink">{c.symbol}</span>
                      <span className="text-[9px] text-muted">{c.code}</span>
                    </button>
                  ))}
                </div>

                <p className="mb-1 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Number Formatting</p>
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      applyNumberFormat(editor, formatSingleNumber);
                      setOpenMenu(null);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                  >
                    <span className="font-medium">Add commas (1,000,000)</span>
                    <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">1,234</span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      applyNumberFormat(editor, formatTwoDecimals);
                      setOpenMenu(null);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                  >
                    <span className="font-medium">Add decimals (.00)</span>
                    <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">.00</span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      applyNumberFormat(editor, stripNumberCommas);
                      setOpenMenu(null);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                  >
                    <span className="font-medium">Remove commas</span>
                    <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">1000000</span>
                  </button>
                </div>

                <div className="mt-2.5 border-t border-line pt-2 text-[10px] text-muted">
                  Tip: Type 4+ digits and press Space for automatic commas.
                </div>
              </div>
            </Dropdown>
          </div>

          <TbBtn onClick={clearFormatting} title="Clear formatting">
            <RemoveFormatting size={14} />
          </TbBtn>

          <span className="mx-1 h-4 w-px bg-line shrink-0" />

          {showWordCount && (
            <span className="hidden items-center gap-2 text-[11px] text-muted sm:flex">
              <span>{words} words</span>
              <span>·</span>
              <span>{chars} chars</span>
            </span>
          )}

          <div className="ml-auto hidden items-center gap-1.5 pr-1 text-[11px] text-muted xl:flex">
            <span className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink">/</span>
            <span>Blocks</span>
          </div>
        </div>
      )}

      <div ref={scrollRef} className="relative flex-1 overflow-x-auto overflow-y-auto">
        <EditorContent editor={editor} className="h-full" />
        {editable && <LinkBubble editor={editor} onEdit={setLink} />}
        {pillPos && editable && (
          <div
            style={{ top: pillPos.top, left: pillPos.left }}
            className="absolute z-40 flex flex-nowrap items-center gap-0.5 whitespace-nowrap rounded-full border border-line bg-card/95 px-1.5 py-1 shadow-2xl backdrop-blur-md max-w-[calc(100vw-2rem)] overflow-x-auto no-scrollbar"
          >
            <span className="shrink-0 px-2 text-[11px] font-semibold text-brand">Table</span>
            <span className="h-4 w-px bg-line shrink-0" />
            {[
              ["t-row", "Row", [
                { label: "Insert row above", run: () => editor.chain().focus().addRowBefore().run() },
                { label: "Insert row below", run: () => editor.chain().focus().addRowAfter().run() },
                { label: "Delete row", danger: true, run: () => editor.chain().focus().deleteRow().run() },
              ]],
              ["t-col", "Column", [
                { label: "Insert column left", run: () => editor.chain().focus().addColumnBefore().run() },
                { label: "Insert column right", run: () => editor.chain().focus().addColumnAfter().run() },
                { label: "Delete column", danger: true, run: () => editor.chain().focus().deleteColumn().run() },
              ]],
              ["t-cell", "Cells", [
                { label: "Merge cells", disabled: !editor.can().mergeCells(), hint: "Drag across two or more cells first", run: () => editor.chain().focus().mergeCells().run() },
                { label: "Split cell", disabled: !editor.can().splitCell(), hint: "Click inside a merged cell first", run: () => editor.chain().focus().splitCell().run() },
              ]],
            ].map(([name, label, items]) => (
              <div key={name} className="relative shrink-0" data-dd>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => toggle(name)}
                  className={`flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-[11.5px] font-medium transition-colors ${
                    openMenu === name ? "bg-brand/10 text-brand" : "text-ink hover:bg-surface"
                  }`}
                >
                  {label}
                  <ChevronDown size={11} />
                </button>
                <Dropdown open={openMenu === name} onClose={closeMenu} className="w-48">
                  <div className="rounded-xl border border-line bg-card p-1 shadow-xl">
                    {items.map((it) => (
                      <button
                        key={it.label}
                        type="button"
                        disabled={it.disabled}
                        title={it.disabled ? it.hint : undefined}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => { it.run(); setOpenMenu(null); }}
                        className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-[12px] transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent ${
                          it.danger ? "text-red-500" : "text-ink"
                        }`}
                      >
                        {it.label}
                      </button>
                    ))}
                  </div>
                </Dropdown>
              </div>
            ))}

            {/* Table Color Picker Dropdown */}
            <div className="relative shrink-0" data-dd>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle("t-color")}
                className={`flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2 text-[11.5px] font-medium transition-colors ${
                  openMenu === "t-color" ? "bg-brand/10 text-brand" : "text-ink hover:bg-surface"
                }`}
                title="Color cell, row, or column"
              >
                <Palette size={12} />
                <span>Color</span>
                <ChevronDown size={11} />
              </button>
              <Dropdown open={openMenu === "t-color"} onClose={closeMenu} className="w-56">
                <div className="rounded-xl border border-line bg-card p-2.5 shadow-2xl">
                  <p className="mb-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Apply Color To</p>
                  {/* Target switcher */}
                  <div className="mb-2.5 flex rounded-lg border border-line bg-surface p-0.5">
                    {[
                      { id: "cell", label: "Cell(s)" },
                      { id: "row", label: "Row" },
                      { id: "col", label: "Column" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setTableColorTarget(t.id)}
                        className={`flex-1 rounded-md py-1 text-center text-[11px] font-medium transition-colors ${
                          tableColorTarget === t.id ? "bg-card text-brand font-semibold shadow-xs" : "text-muted hover:text-ink"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {/* Swatches grid */}
                  <div className="grid grid-cols-5 gap-1.5">
                    {TABLE_CELL_COLORS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        title={c.label}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          if (tableColorTarget === "cell") setCellColor(editor, c.color);
                          else if (tableColorTarget === "row") setTableRowColor(editor, c.color);
                          else if (tableColorTarget === "col") setTableColumnColor(editor, c.color);
                          setOpenMenu(null);
                        }}
                        className={`group relative flex h-7 w-7 items-center justify-center rounded-lg border border-line transition-transform hover:scale-110 ${
                          !c.color ? "border-dashed" : ""
                        }`}
                        style={{ backgroundColor: c.color || "transparent" }}
                      >
                        {!c.color ? (
                          <span className="text-[10px] font-bold text-muted">✕</span>
                        ) : (
                          <span className="h-2 w-2 rounded-full opacity-60" style={{ backgroundColor: c.bg }} />
                        )}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (tableColorTarget === "cell") setCellColor(editor, null);
                      else if (tableColorTarget === "row") setTableRowColor(editor, null);
                      else if (tableColorTarget === "col") setTableColumnColor(editor, null);
                      setOpenMenu(null);
                    }}
                    className="mt-2 w-full rounded-lg border border-line py-1 text-[11px] font-medium text-muted hover:bg-surface hover:text-ink"
                  >
                    Clear color
                  </button>
                </div>
              </Dropdown>
            </div>

            {/* Table Border Color Picker Dropdown */}
            <div className="relative shrink-0" data-dd>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle("t-border")}
                className={`flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2 text-[11.5px] font-medium transition-colors ${
                  openMenu === "t-border" ? "bg-brand/10 text-brand" : "text-ink hover:bg-surface"
                }`}
                title="Border color for cell, row, or column"
              >
                <Paintbrush size={12} />
                <span>Border</span>
                <ChevronDown size={11} />
              </button>
              <Dropdown open={openMenu === "t-border"} onClose={closeMenu} className="w-56">
                <div className="rounded-xl border border-line bg-card p-2.5 shadow-2xl">
                  <p className="mb-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Border Color</p>
                  {/* Target switcher */}
                  <div className="mb-2.5 flex rounded-lg border border-line bg-surface p-0.5">
                    {[
                      { id: "cell", label: "Cell(s)" },
                      { id: "row", label: "Row" },
                      { id: "col", label: "Column" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setTableBorderTarget(t.id)}
                        className={`flex-1 rounded-md py-1 text-center text-[11px] font-medium transition-colors ${
                          tableBorderTarget === t.id ? "bg-card text-brand font-semibold shadow-xs" : "text-muted hover:text-ink"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {/* Swatches grid */}
                  <div className="grid grid-cols-5 gap-1.5">
                    {TABLE_BORDER_COLORS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        title={c.label}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          if (tableBorderTarget === "cell") setCellBorderColor(editor, c.color);
                          else if (tableBorderTarget === "row") setTableRowBorderColor(editor, c.color);
                          else if (tableBorderTarget === "col") setTableColumnBorderColor(editor, c.color);
                          setOpenMenu(null);
                        }}
                        className={`group relative flex h-7 w-7 items-center justify-center rounded-lg border transition-transform hover:scale-110 ${
                          !c.color ? "border-dashed border-line" : ""
                        }`}
                        style={{
                          borderColor: c.color || undefined,
                          borderWidth: c.color ? 2 : undefined,
                        }}
                      >
                        {!c.color ? (
                          <span className="text-[10px] font-bold text-muted">✕</span>
                        ) : (
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.swatch }} />
                        )}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (tableBorderTarget === "cell") setCellBorderColor(editor, null);
                      else if (tableBorderTarget === "row") setTableRowBorderColor(editor, null);
                      else if (tableBorderTarget === "col") setTableColumnBorderColor(editor, null);
                      setOpenMenu(null);
                    }}
                    className="mt-2 w-full rounded-lg border border-line py-1 text-[11px] font-medium text-muted hover:bg-surface hover:text-ink"
                  >
                    Clear border color
                  </button>
                </div>
              </Dropdown>
            </div>

            {/* Table Border Width / Thickness Dropdown */}
            <div className="relative shrink-0" data-dd>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle("t-width")}
                className={`flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2 text-[11.5px] font-medium transition-colors ${
                  openMenu === "t-width" ? "bg-brand/10 text-brand" : "text-ink hover:bg-surface"
                }`}
                title="Border thickness for cell, row, or column"
              >
                <SeparatorHorizontal size={12} />
                <span>Width</span>
                <ChevronDown size={11} />
              </button>
              <Dropdown open={openMenu === "t-width"} onClose={closeMenu} align="right" className="w-52">
                <div className="rounded-xl border border-line bg-card p-2.5 shadow-2xl">
                  <p className="mb-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Border Thickness</p>
                  {/* Target switcher */}
                  <div className="mb-2.5 flex rounded-lg border border-line bg-surface p-0.5">
                    {[
                      { id: "cell", label: "Cell(s)" },
                      { id: "row", label: "Row" },
                      { id: "col", label: "Column" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setBorderWidthTarget(t.id)}
                        className={`flex-1 rounded-md py-1 text-center text-[11px] font-medium transition-colors ${
                          borderWidthTarget === t.id ? "bg-card text-brand font-semibold shadow-xs" : "text-muted hover:text-ink"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {/* Width options */}
                  <div className="flex flex-col gap-0.5">
                    {BORDER_WIDTHS.map((w) => (
                      <button
                        key={w.value}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          const val = w.value === "0" ? null : w.value;
                          if (borderWidthTarget === "cell") setCellBorderWidth(editor, val);
                          else if (borderWidthTarget === "row") setTableRowBorderWidth(editor, val);
                          else if (borderWidthTarget === "col") setTableColumnBorderWidth(editor, val);
                          setOpenMenu(null);
                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-[12px] transition-colors hover:bg-surface"
                      >
                        <span className="flex h-4 w-10 items-center justify-center">
                          {w.value === "0" ? (
                            <span className="text-[10px] text-muted">—</span>
                          ) : (
                            <span
                              className="w-full rounded-sm bg-ink"
                              style={{ height: `${w.value}px` }}
                            />
                          )}
                        </span>
                        <span className="text-ink">{w.label}</span>
                        <span className="ml-auto text-[10px] text-muted">{w.value}px</span>
                      </button>
                    ))}
                  </div>
                </div>
              </Dropdown>
            </div>

            {/* Table Numbers & Currency Dropdown */}
            <div className="relative shrink-0" data-dd>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle("t-numbers")}
                className={`flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2 text-[11.5px] font-medium transition-colors ${
                  openMenu === "t-numbers" ? "bg-brand/10 text-brand" : "text-ink hover:bg-surface"
                }`}
                title="Format numbers & currency in table"
              >
                <CircleDollarSign size={12} />
                <span>1,234</span>
                <ChevronDown size={11} />
              </button>
              <Dropdown open={openMenu === "t-numbers"} onClose={closeMenu} align="right" className="w-60">
                <div className="rounded-xl border border-line bg-card p-2.5 shadow-2xl">
                  <p className="mb-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Apply To</p>
                  {/* Target switcher */}
                  <div className="mb-2.5 flex rounded-lg border border-line bg-surface p-0.5">
                    {[
                      { id: "cell", label: "Cell" },
                      { id: "col", label: "Entire Column" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setTableNumberTarget(t.id)}
                        className={`flex-1 rounded-md py-1 text-center text-[11px] font-medium transition-colors ${
                          tableNumberTarget === t.id ? "bg-card text-brand font-semibold shadow-xs" : "text-muted hover:text-ink"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <p className="mb-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Add Currency & Commas</p>
                  <div className="grid grid-cols-5 gap-1.5 mb-2.5">
                    {CURRENCY_SYMBOLS.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        title={`${c.name} (${c.sub})`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          if (tableNumberTarget === "col") {
                            formatTableColumn(editor, formatSingleNumber, c.symbol);
                          } else {
                            applyNumberFormat(editor, formatSingleNumber, c.symbol);
                          }
                          setOpenMenu(null);
                        }}
                        className="flex flex-col items-center justify-center rounded-lg border border-line py-1 transition-colors hover:border-brand hover:bg-brand/5 hover:text-brand"
                      >
                        <span className="text-[12px] font-bold text-ink">{c.symbol}</span>
                        <span className="text-[8px] text-muted">{c.code}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (tableNumberTarget === "col") formatTableColumn(editor, formatSingleNumber);
                        else applyNumberFormat(editor, formatSingleNumber);
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-ink transition-colors hover:bg-surface"
                    >
                      <span>Add commas (1,000,000)</span>
                      <span className="font-mono text-[10px] text-muted">1,234</span>
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (tableNumberTarget === "col") formatTableColumn(editor, formatTwoDecimals);
                        else applyNumberFormat(editor, formatTwoDecimals);
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-ink transition-colors hover:bg-surface"
                    >
                      <span>Add decimals (.00)</span>
                      <span className="font-mono text-[10px] text-muted">.00</span>
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (tableNumberTarget === "col") formatTableColumn(editor, stripNumberCommas);
                        else applyNumberFormat(editor, stripNumberCommas);
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-ink transition-colors hover:bg-surface"
                    >
                      <span>Remove commas</span>
                      <span className="font-mono text-[10px] text-muted">1000000</span>
                    </button>
                  </div>
                </div>
              </Dropdown>
            </div>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().toggleHeaderRow().run()}
              title="Turn the top row into a header, or back"
              className="flex h-7 shrink-0 items-center rounded-full px-2 text-[11.5px] font-medium text-ink transition-colors hover:bg-surface"
            >
              Header
            </button>
            <span className="h-4 w-px bg-line shrink-0" />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => { editor.chain().focus().deleteTable().run(); setOpenMenu(null); }}
              title="Delete the whole table"
              className="flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-[11.5px] font-medium text-red-500 transition-colors hover:bg-red-500/10"
            >
              <Trash2 size={12} />
              Delete
            </button>
          </div>
        )}
        {slashOpen && editable && <SlashMenu editor={editor} onClose={() => setSlashOpen(false)} />}
      </div>
    </div>
  );
}

/* ---------- Read-only renderer (for previews) ----------
   FIX: this used to inject the saved HTML straight into the page (dangerouslySetInnerHTML).
   Anyone with edit access could save <img onerror=...> and run script for every teammate who opens the preview.
   Now the HTML is passed through the editor's schema, which drops anything that is not a known node or mark. */
export function RelayEditorReadonly({ content, className = "" }) {
  const extensions = useMemo(() => buildExtensions({ readonly: true }), []);
  const editor = useEditor({
    editable: false,
    extensions,
    content: content || "",
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: { attributes: { class: "tiptap-editor" } },
  });
  useEffect(() => {
    if (editor) editor.commands.setContent(content || "", { emitUpdate: false });
  }, [editor, content]);
  if (!editor) return null;
  return (
    <div className="overflow-x-auto max-w-full">
      <style dangerouslySetInnerHTML={{ __html: EDITOR_LIST_STYLES }} />
      <EditorContent editor={editor} className={className} />
    </div>
  );
}