"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { AipifyAlert } from "@/components/partners-portal/design/AipifyAlert";
import { SalesPartnerConfirmDialog } from "@/components/app/sales-partner-commercial/SalesPartnerConfirmDialog";
import { MODULE_TYPES, type AcademyCourse, type AcademyModule, type AcademyStudioLabels } from "@/lib/academy-studio";
import { parseAcademyModuleContent } from "@/lib/academy-studio/module-content";
import { AcademyModuleContentView } from "@/components/app/academy/AcademyModuleContentView";
import { AcademyStudioSelect } from "@/components/academy-studio/AcademyStudioSelect";

type Props = {
  course: AcademyCourse;
  labels: AcademyStudioLabels;
  surface: string;
  busy: boolean;
  onCenter: (center: unknown) => void;
  onNotice: (notice: string, tone?: "success" | "error" | "warning" | "info") => void;
};

function emptyDraft() {
  return {
    moduleId: "",
    title: "",
    moduleType: "reading",
    minutes: "15",
    body: "",
    imageUrl: "",
    imageAlt: "",
    imageCaption: "",
    videoUrl: "",
    videoCaption: "",
    transcript: "",
    linkLabel: "",
    linkUrl: "",
    showImage: false,
    showVideo: false,
    showLink: false,
  };
}

function draftFromModule(module: AcademyModule) {
  const content = parseAcademyModuleContent(module.content);
  const firstLink = content.links[0];
  return {
    moduleId: module.id,
    title: module.title,
    moduleType: module.module_type,
    minutes: String(module.estimated_minutes),
    body: content.body,
    imageUrl: content.image_url ?? "",
    imageAlt: content.image_alt,
    imageCaption: content.image_caption,
    videoUrl: content.video_url ?? "",
    videoCaption: content.video_caption,
    transcript: content.transcript,
    linkLabel: firstLink?.label ?? "",
    linkUrl: firstLink?.href ?? "",
    showImage: Boolean(content.image_url),
    showVideo: Boolean(content.video_url),
    showLink: Boolean(firstLink?.href),
  };
}

export function AcademyStudioModuleEditor({ course, labels, surface, busy, onCenter, onNotice }: Props) {
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [baseline, setBaseline] = useState(emptyDraft);
  const [pendingDraft, setPendingDraft] = useState<null | { kind: "create" } | { kind: "edit"; module: AcademyModule } | { kind: "close" }>(
    null,
  );
  const [pendingSelectTitle, setPendingSelectTitle] = useState<string | null>(null);
  const dirty = editorOpen && JSON.stringify(draft) !== JSON.stringify(baseline);
  const modules = useMemo(
    () => [...course.modules].sort((a, b) => a.module_order - b.module_order),
    [course.modules],
  );
  const visible = modules.filter((module) =>
    module.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const applyEdit = (module: AcademyModule) => {
    const next = draftFromModule(module);
    setDraft(next);
    setBaseline(next);
    setEditorOpen(true);
  };

  const applyCreate = () => {
    const next = emptyDraft();
    setDraft(next);
    setBaseline(next);
    setEditorOpen(true);
  };

  useEffect(() => {
    if (pendingSelectTitle) {
      const match = modules.find((module) => module.title === pendingSelectTitle);
      if (match) {
        applyEdit(match);
        setPendingSelectTitle(null);
      }
      return;
    }
    if (dirty) return;
    if (editorOpen && !draft.moduleId) return;
    if (modules.length === 0) return;
    if (draft.moduleId && modules.some((module) => module.id === draft.moduleId)) {
      if (!editorOpen) applyEdit(modules.find((module) => module.id === draft.moduleId) ?? modules[0]!);
      return;
    }
    applyEdit(modules[0]!);
  }, [course.id, dirty, draft.moduleId, editorOpen, modules, pendingSelectTitle]);

  const startEdit = (module: AcademyModule) => {
    if (dirty) {
      setPendingDraft({ kind: "edit", module });
      return;
    }
    applyEdit(module);
  };

  const startCreate = () => {
    if (dirty) {
      setPendingDraft({ kind: "create" });
      return;
    }
    applyCreate();
  };

  const post = async (payload: Record<string, unknown>) => {
    setSaving(true);
    try {
      const res = await fetch("/api/academy-studio/modules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ surface, course_id: course.id, ...payload }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; center?: unknown };
      if (!res.ok) {
        onNotice(
          data.error === "chapters_unavailable"
            ? labels.chaptersUnavailable ?? labels.saveFailed ?? labels.youDecide
            : labels.saveFailed ?? labels.youDecide,
          "error",
        );
        return false;
      }
      if (data.center) onCenter(data.center);
      return true;
    } finally {
      setSaving(false);
    }
  };

  const saveDisabledReason = !draft.title.trim() ? labels.chapterTitleRequired ?? labels.chapterTitle : null;
  const typeLabel = (module: AcademyModule) =>
    labels.moduleTypes[module.module_type] ?? module.module_type;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
      <aside className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-gray-900">{labels.sections.modules}</h3>
          <button
            type="button"
            className="rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-medium text-white"
            onClick={startCreate}
          >
            {labels.newChapter ?? labels.addChapter}
          </button>
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={labels.searchChapters ?? labels.searchCourses}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        {modules.length === 0 ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-600">{labels.chaptersEmpty ?? labels.emptyState}</p>
            <button
              type="button"
              className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white"
              onClick={startCreate}
            >
              {labels.createFirstChapter ?? labels.newChapter ?? labels.addChapter}
            </button>
          </div>
        ) : visible.length === 0 ? (
          <p className="text-sm text-gray-600">{labels.chaptersEmpty ?? labels.emptyState}</p>
        ) : (
          <ol className="space-y-2">
            {visible.map((module) => {
              const index = modules.findIndex((item) => item.id === module.id);
              const active = draft.moduleId === module.id;
              return (
                <li
                  key={module.id}
                  className={`rounded-lg border px-3 py-2 ${
                    active ? "border-2 border-[#16A34A] bg-white" : "border-gray-100"
                  }`}
                >
                  <button type="button" className="w-full text-left" onClick={() => startEdit(module)}>
                    <span className="block text-sm font-medium text-gray-900">
                      {module.module_order}. {module.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-gray-600">
                      {typeLabel(module)} · {module.estimated_minutes} {labels.chapterMinutesUnit ?? labels.chapterMinutes}
                    </span>
                  </button>
                  <div className="mt-2 flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busy || saving || index <= 0}
                      aria-label={labels.moveChapterUpAria ?? labels.moveChapterUp ?? labels.moveCategoryUp}
                      title={labels.moveChapterUpAria ?? labels.moveChapterUp ?? labels.moveCategoryUp}
                      className="rounded-md p-1.5 text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                      onClick={() => {
                        const ids = modules.map((item) => item.id);
                        const swap = ids[index - 1];
                        ids[index - 1] = ids[index];
                        ids[index] = swap;
                        void post({ action: "reorder", module_ids: ids });
                      }}
                    >
                      <ChevronUp className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      disabled={busy || saving || index < 0 || index >= modules.length - 1}
                      aria-label={labels.moveChapterDownAria ?? labels.moveChapterDown ?? labels.moveCategoryDown}
                      title={labels.moveChapterDownAria ?? labels.moveChapterDown ?? labels.moveCategoryDown}
                      className="rounded-md p-1.5 text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                      onClick={() => {
                        const ids = modules.map((item) => item.id);
                        const swap = ids[index + 1];
                        ids[index + 1] = ids[index];
                        ids[index] = swap;
                        void post({ action: "reorder", module_ids: ids });
                      }}
                    >
                      <ChevronDown className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      disabled={busy || saving}
                      aria-label={labels.removeChapterAria ?? labels.removeChapter ?? labels.archiveCourse}
                      title={labels.removeChapterAria ?? labels.removeChapter ?? labels.archiveCourse}
                      className="rounded-md p-1.5 text-amber-800 hover:bg-amber-50 disabled:opacity-40"
                      onClick={() => setRemoveId(module.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </aside>
      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        {!editorOpen ? (
          <p className="text-sm text-gray-600">
            {modules.length === 0
              ? labels.createFirstChapter ?? labels.chaptersEmpty
              : labels.selectChapter ?? labels.chaptersEmpty}
          </p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-gray-900">{labels.chapterBody}</h4>
              <label className="flex flex-col gap-1 text-sm text-gray-700">
                <span>{labels.chapterTitle}</span>
                <input
                  value={draft.title}
                  onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                  className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <AcademyStudioSelect
                  value={draft.moduleType}
                  onChange={(value) => setDraft((current) => ({ ...current, moduleType: value }))}
                  label={labels.chapterType ?? labels.table.title}
                  options={MODULE_TYPES.map((type) => ({
                    value: type,
                    label: labels.moduleTypes[type],
                  }))}
                />
                <label className="flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm">
                  <span className="shrink-0 text-gray-600">{labels.chapterMinutes}</span>
                  <input
                    value={draft.minutes}
                    onChange={(event) => setDraft((current) => ({ ...current, minutes: event.target.value }))}
                    inputMode="numeric"
                    aria-label={labels.chapterMinutes}
                    className="w-16 bg-transparent text-right outline-none"
                  />
                  <span>{labels.chapterMinutesUnit ?? labels.chapterMinutes}</span>
                </label>
              </div>
              <label className="flex flex-col gap-1 text-sm text-gray-700">
                <span>{labels.chapterBody}</span>
                <textarea
                  value={draft.body}
                  onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
                  className="min-h-[160px] rounded-lg border border-gray-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
                onClick={() => setDraft((current) => ({ ...current, showImage: true }))}
              >
                {labels.addChapterImage ?? labels.chapterImageUpload}
              </button>
              <button
                type="button"
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
                onClick={() => setDraft((current) => ({ ...current, showVideo: true }))}
              >
                {labels.addChapterVideo ?? labels.chapterVideoUrl}
              </button>
              <button
                type="button"
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
                onClick={() => setDraft((current) => ({ ...current, showLink: true }))}
              >
                {labels.addLink}
              </button>
            </div>
            {draft.showImage ? (
              <div className="space-y-2 rounded-xl border border-gray-100 p-3">
                <h4 className="text-sm font-semibold text-gray-900">{labels.chapterImageUpload}</h4>
                <label className="flex flex-col gap-1 text-sm text-gray-700">
                  <span>{labels.chapterImageUpload}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (!file) return;
                      const form = new FormData();
                      form.set("surface", surface);
                      form.set("course_id", course.id);
                      form.set("file", file);
                      void fetch("/api/academy-studio/media/upload", { method: "POST", body: form })
                        .then(async (res) => {
                          const data = (await res.json().catch(() => ({}))) as {
                            image_url?: string;
                            error?: string;
                          };
                          if (!res.ok || !data.image_url) {
                            onNotice(
                              labels.chapterImageUploadUnavailable ?? labels.saveFailed ?? labels.youDecide,
                              "error",
                            );
                            return;
                          }
                          setDraft((current) => ({ ...current, imageUrl: data.image_url ?? current.imageUrl }));
                          onNotice(labels.chapterImageUploaded ?? labels.saved ?? labels.youDecide, "info");
                        })
                        .catch(() => {
                          onNotice(
                            labels.chapterImageUploadUnavailable ?? labels.saveFailed ?? labels.youDecide,
                            "error",
                          );
                        });
                    }}
                  />
                </label>
                {draft.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- chapter preview uses authorized media URL
                  <img src={draft.imageUrl} alt={draft.imageAlt || draft.title} className="max-h-48 rounded-lg object-cover" />
                ) : null}
                <label className="flex flex-col gap-1 text-sm text-gray-700">
                  <span>{labels.chapterImageUrl}</span>
                  <input
                    value={draft.imageUrl}
                    onChange={(event) => setDraft((current) => ({ ...current, imageUrl: event.target.value }))}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm text-gray-700">
                  <span>{labels.chapterImageAlt}</span>
                  <input
                    value={draft.imageAlt}
                    onChange={(event) => setDraft((current) => ({ ...current, imageAlt: event.target.value }))}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm text-gray-700">
                  <span>{labels.chapterImageCaption}</span>
                  <input
                    value={draft.imageCaption}
                    onChange={(event) => setDraft((current) => ({ ...current, imageCaption: event.target.value }))}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  />
                </label>
              </div>
            ) : null}
            {draft.showVideo ? (
              <div className="space-y-2 rounded-xl border border-gray-100 p-3">
                <h4 className="text-sm font-semibold text-gray-900">{labels.chapterVideoUrl}</h4>
                <label className="flex flex-col gap-1 text-sm text-gray-700">
                  <span>{labels.chapterVideoUrl}</span>
                  <input
                    value={draft.videoUrl}
                    onChange={(event) => setDraft((current) => ({ ...current, videoUrl: event.target.value }))}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm text-gray-700">
                  <span>{labels.chapterVideoCaption}</span>
                  <input
                    value={draft.videoCaption}
                    onChange={(event) => setDraft((current) => ({ ...current, videoCaption: event.target.value }))}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm text-gray-700">
                  <span>{labels.chapterTranscript}</span>
                  <textarea
                    value={draft.transcript}
                    onChange={(event) => setDraft((current) => ({ ...current, transcript: event.target.value }))}
                    className="min-h-[72px] rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  />
                </label>
              </div>
            ) : null}
            {draft.showLink ? (
              <div className="flex flex-wrap gap-2 rounded-xl border border-gray-100 p-3">
                <h4 className="w-full text-sm font-semibold text-gray-900">{labels.addLink}</h4>
                <label className="flex min-w-[140px] flex-1 flex-col gap-1 text-sm text-gray-700">
                  <span>{labels.chapterLinkLabel}</span>
                  <input
                    value={draft.linkLabel}
                    onChange={(event) => setDraft((current) => ({ ...current, linkLabel: event.target.value }))}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  />
                </label>
                <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-sm text-gray-700">
                  <span>{labels.chapterLinkUrl}</span>
                  <input
                    value={draft.linkUrl}
                    onChange={(event) => setDraft((current) => ({ ...current, linkUrl: event.target.value }))}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  />
                </label>
              </div>
            ) : null}
            {draft.moduleId ? (
              <AcademyModuleContentView
                content={{
                  body: draft.body,
                  image_url: draft.imageUrl,
                  image_alt: draft.imageAlt,
                  image_caption: draft.imageCaption,
                  video_url: draft.videoUrl,
                  video_caption: draft.videoCaption,
                  transcript: draft.transcript,
                  links: draft.linkUrl.trim()
                    ? [{ label: draft.linkLabel.trim() || draft.linkUrl.trim(), href: draft.linkUrl.trim() }]
                    : [],
                }}
                emptyLabel={labels.chaptersEmpty ?? labels.emptyState}
              />
            ) : null}
            {saveDisabledReason ? <AipifyAlert tone="warning">{saveDisabledReason}</AipifyAlert> : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || saving || Boolean(saveDisabledReason)}
                className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                onClick={() => {
                  const createdTitle = draft.title.trim();
                  const editingId = draft.moduleId;
                  void post({
                    action: "upsert",
                    module_id: draft.moduleId || undefined,
                    title: createdTitle,
                    module_type: draft.moduleType,
                    estimated_minutes: Number(draft.minutes) || 15,
                    body: draft.body,
                    image_url: draft.imageUrl,
                    image_alt: draft.imageAlt,
                    image_caption: draft.imageCaption,
                    video_url: draft.videoUrl,
                    video_caption: draft.videoCaption,
                    transcript: draft.transcript,
                    links: draft.linkUrl.trim()
                      ? [{ label: draft.linkLabel.trim() || draft.linkUrl.trim(), href: draft.linkUrl.trim() }]
                      : [],
                  }).then((ok) => {
                    if (!ok) return;
                    onNotice(labels.chapterSaved ?? labels.saved ?? labels.youDecide, "success");
                    if (editingId) {
                      setBaseline(draft);
                      return;
                    }
                    setPendingSelectTitle(createdTitle);
                    setDraft(emptyDraft());
                    setBaseline(emptyDraft());
                    setEditorOpen(false);
                  });
                }}
              >
                {draft.moduleId ? labels.saveChapter ?? labels.saveCourse : labels.addChapter}
              </button>
              <button
                type="button"
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                onClick={() => {
                  if (dirty) {
                    setPendingDraft({ kind: "close" });
                    return;
                  }
                  setDraft(emptyDraft());
                  setBaseline(emptyDraft());
                  setEditorOpen(false);
                }}
              >
                {labels.cancelEdit ?? labels.back}
              </button>
            </div>
          </div>
        )}
      </section>
      <SalesPartnerConfirmDialog
        open={Boolean(pendingDraft)}
        title={labels.unsavedChangesTitle ?? labels.unsavedChangesConfirm ?? labels.youDecide}
        body={labels.unsavedChangesConfirm ?? labels.youDecide}
        confirmLabel={labels.leaveWithoutSaving ?? labels.cancelEdit ?? labels.back}
        cancelLabel={labels.keepEditing ?? labels.cancelEdit ?? labels.back}
        onCancel={() => setPendingDraft(null)}
        onConfirm={() => {
          const next = pendingDraft;
          setPendingDraft(null);
          if (!next) return;
          if (next.kind === "create") applyCreate();
          else if (next.kind === "edit") applyEdit(next.module);
          else {
            setDraft(emptyDraft());
            setBaseline(emptyDraft());
            setEditorOpen(false);
          }
        }}
      />
      <SalesPartnerConfirmDialog
        open={Boolean(removeId)}
        title={labels.removeChapter ?? labels.archiveCourse ?? labels.table.actions}
        body={labels.removeChapterConfirm ?? labels.chapterRemoved ?? labels.youDecide}
        confirmLabel={labels.removeChapter ?? labels.archiveCourse ?? labels.table.actions}
        cancelLabel={labels.cancelEdit ?? labels.back}
        busy={saving}
        onCancel={() => setRemoveId(null)}
        onConfirm={() => {
          const moduleId = removeId;
          setRemoveId(null);
          if (!moduleId) return;
          void post({ action: "delete", module_id: moduleId }).then((ok) => {
            if (ok) {
              onNotice(labels.chapterRemoved ?? labels.saved ?? labels.youDecide, "success");
              if (draft.moduleId === moduleId) {
                setDraft(emptyDraft());
                setBaseline(emptyDraft());
                setEditorOpen(false);
              }
            }
          });
        }}
      />
    </div>
  );
}
