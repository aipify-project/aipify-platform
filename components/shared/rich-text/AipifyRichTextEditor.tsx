"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  Underline,
  Undo2,
} from "lucide-react";
import { sanitizeSellerCommissionTermsHtml } from "@/lib/sales-partner-commercial-product/seller-commission-terms-sanitize";

export type AipifyRichTextEditorLabels = {
  toolbarAria: string;
  bold: string;
  italic: string;
  underline: string;
  heading: string;
  bulletList: string;
  numberedList: string;
  alignLeft: string;
  alignCenter: string;
  alignRight: string;
  link: string;
  linkPrompt: string;
  undo: string;
  redo: string;
};

type Props = {
  valueHtml: string;
  onChange: (html: string) => void;
  labels: AipifyRichTextEditorLabels;
  disabled?: boolean;
  minHeightClassName?: string;
};

/**
 * Shared allowlisted rich-text editor for company seller commission terms.
 * Uses contentEditable + document.execCommand; output is sanitized on change.
 */
export function AipifyRichTextEditor({
  valueHtml,
  onChange,
  labels,
  disabled = false,
  minHeightClassName = "min-h-[280px]",
}: Props) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const el = editorRef.current;
    if (!el || focused) return;
    const next = sanitizeSellerCommissionTermsHtml(valueHtml);
    if (el.innerHTML !== next) {
      el.innerHTML = next || "<p><br /></p>";
    }
  }, [valueHtml, focused]);

  function emitChange() {
    const el = editorRef.current;
    if (!el) return;
    onChange(sanitizeSellerCommissionTermsHtml(el.innerHTML));
  }

  function run(command: string, value?: string) {
    if (disabled) return;
    editorRef.current?.focus();
    try {
      document.execCommand(command, false, value);
    } catch {
      /* ignore unsupported command */
    }
    emitChange();
  }

  function applyLink() {
    if (disabled) return;
    const href = window.prompt(labels.linkPrompt, "https://");
    if (!href) return;
    const trimmed = href.trim();
    if (
      !trimmed.startsWith("https://") &&
      !trimmed.startsWith("mailto:") &&
      !trimmed.startsWith("/") &&
      !trimmed.startsWith("#")
    ) {
      return;
    }
    run("createLink", trimmed);
  }

  const btnClass =
    "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-primary)] hover:bg-[color:var(--aipify-surface-muted,#F7F6F3)] disabled:opacity-40";

  return (
    <div className="overflow-hidden rounded-2xl border border-[color:var(--aipify-border)] bg-white">
      <div
        role="toolbar"
        aria-label={labels.toolbarAria}
        className="flex flex-wrap gap-1 border-b border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted,#F7F6F3)] px-2 py-2"
      >
        <button type="button" className={btnClass} disabled={disabled} aria-label={labels.undo} onClick={() => run("undo")}>
          <Undo2 className="h-4 w-4" />
        </button>
        <button type="button" className={btnClass} disabled={disabled} aria-label={labels.redo} onClick={() => run("redo")}>
          <Redo2 className="h-4 w-4" />
        </button>
        <span className="mx-1 w-px self-stretch bg-[color:var(--aipify-border)]" aria-hidden />
        <button type="button" className={btnClass} disabled={disabled} aria-label={labels.bold} onClick={() => run("bold")}>
          <Bold className="h-4 w-4" />
        </button>
        <button type="button" className={btnClass} disabled={disabled} aria-label={labels.italic} onClick={() => run("italic")}>
          <Italic className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={btnClass}
          disabled={disabled}
          aria-label={labels.underline}
          onClick={() => run("underline")}
        >
          <Underline className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={btnClass}
          disabled={disabled}
          aria-label={labels.heading}
          onClick={() => run("formatBlock", "h2")}
        >
          <Heading2 className="h-4 w-4" />
        </button>
        <span className="mx-1 w-px self-stretch bg-[color:var(--aipify-border)]" aria-hidden />
        <button
          type="button"
          className={btnClass}
          disabled={disabled}
          aria-label={labels.bulletList}
          onClick={() => run("insertUnorderedList")}
        >
          <List className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={btnClass}
          disabled={disabled}
          aria-label={labels.numberedList}
          onClick={() => run("insertOrderedList")}
        >
          <ListOrdered className="h-4 w-4" />
        </button>
        <span className="mx-1 w-px self-stretch bg-[color:var(--aipify-border)]" aria-hidden />
        <button
          type="button"
          className={btnClass}
          disabled={disabled}
          aria-label={labels.alignLeft}
          onClick={() => run("justifyLeft")}
        >
          <AlignLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={btnClass}
          disabled={disabled}
          aria-label={labels.alignCenter}
          onClick={() => run("justifyCenter")}
        >
          <AlignCenter className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={btnClass}
          disabled={disabled}
          aria-label={labels.alignRight}
          onClick={() => run("justifyRight")}
        >
          <AlignRight className="h-4 w-4" />
        </button>
        <button type="button" className={btnClass} disabled={disabled} aria-label={labels.link} onClick={applyLink}>
          <Link2 className="h-4 w-4" />
        </button>
      </div>
      <div
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        contentEditable={!disabled}
        suppressContentEditableWarning
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          emitChange();
        }}
        onInput={emitChange}
        className={`${minHeightClassName} prose prose-slate max-w-none px-4 py-3 text-sm text-[color:var(--aipify-text-primary)] outline-none focus:ring-2 focus:ring-inset focus:ring-[#7C3AED]/30`}
      />
    </div>
  );
}
