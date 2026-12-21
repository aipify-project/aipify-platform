"use client";

import { useState } from "react";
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
  };
}

export function AcademyStudioModuleEditor({ course, labels, surface, busy, onCenter, onNotice }: Props) {
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);
  const modules = [...course.modules].sort((a, b) => a.module_order - b.module_order);

  const startEdit = (module: AcademyModule) => {
    const content = parseAcademyModuleContent(module.content);
    const firstLink = content.links[0];
    setDraft({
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
    });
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

  return (
    <div className="mt-4 space-y-3 border-t border-gray-100 pt-3">
      <h3 className="text-sm font-medium text-gray-900">{labels.sections.modules}</h3>
      {modules.length === 0 ? (
        <p className="text-xs text-gray-600">{labels.chaptersEmpty ?? labels.emptyState}</p>
      ) : (
        <ol className="space-y-2">
          {modules.map((module, index) => (
            <li key={module.id} className="rounded-lg border border-gray-100 px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-gray-800">
                  {module.module_order}. {module.title} — {labels.moduleTypes[module.module_type]}
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || saving || index === 0}
                    className="text-xs font-medium text-indigo-700 disabled:opacity-50"
                    onClick={() => {
                      const ids = modules.map((item) => item.id);
                      const swap = ids[index - 1];
                      ids[index - 1] = ids[index];
                      ids[index] = swap;
                      void post({ action: "reorder", module_ids: ids });
                    }}
                  >
                    {labels.moveChapterUp ?? labels.moveCategoryUp}
                  </button>
                  <button
                    type="button"
                    disabled={busy || saving || index === modules.length - 1}
                    className="text-xs font-medium text-indigo-700 disabled:opacity-50"
                    onClick={() => {
                      const ids = modules.map((item) => item.id);
                      const swap = ids[index + 1];
                      ids[index + 1] = ids[index];
                      ids[index] = swap;
                      void post({ action: "reorder", module_ids: ids });
                    }}
                  >
                    {labels.moveChapterDown ?? labels.moveCategoryDown}
                  </button>
                  <button
                    type="button"
                    className="text-xs font-medium text-indigo-700"
                    onClick={() => startEdit(module)}
                  >
                    {labels.editChapter ?? labels.editCourse}
                  </button>
                  <button
                    type="button"
                    disabled={busy || saving}
                    className="text-xs font-medium text-amber-800 disabled:opacity-50"
                    onClick={() => {
                      void post({ action: "delete", module_id: module.id }).then((ok) => {
                        if (ok) onNotice(labels.chapterRemoved ?? labels.saved ?? labels.youDecide, "success");
                      });
                    }}
                  >
                    {labels.removeChapter ?? labels.archiveCourse}
                  </button>
                </div>
              </div>
              <AcademyModuleContentView
                content={module.content}
                emptyLabel={labels.chaptersEmpty ?? labels.emptyState}
              />
            </li>
          ))}
        </ol>
      )}
      <div className="grid gap-2">
        <input
          value={draft.title}
          onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
          placeholder={labels.chapterTitle ?? labels.table.title}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap gap-2">
          <AcademyStudioSelect
            value={draft.moduleType}
            onChange={(value) => setDraft((current) => ({ ...current, moduleType: value }))}
            label={labels.chapterType ?? labels.table.title}
            options={MODULE_TYPES.map((type) => ({
              value: type,
              label: labels.moduleTypes[type],
            }))}
          />
          <input
            value={draft.minutes}
            onChange={(event) => setDraft((current) => ({ ...current, minutes: event.target.value }))}
            placeholder={labels.chapterMinutes ?? labels.table.duration}
            className="w-28 rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
        </div>
        <textarea
          value={draft.body}
          onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
          placeholder={labels.chapterBody ?? labels.descriptionLabel}
          className="min-h-[96px] rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        <label className="flex flex-col gap-1 text-sm text-gray-700">
          <span>{labels.chapterImageUpload ?? labels.chapterImageUrl}</span>
          <input
            type="file"
            accept="image/*"
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              const form = new FormData();
              form.set("surface", surface);
              form.set("course_id", course.id);
              form.set("file", file);
              void fetch("/api/academy-studio/media/upload", {
                method: "POST",
                body: form,
              })
                .then(async (res) => {
                  const data = (await res.json().catch(() => ({}))) as {
                    ok?: boolean;
                    image_url?: string;
                    error?: string;
                  };
                  if (!res.ok || !data.image_url) {
                    onNotice(
                      labels.chapterImageUploadUnavailable ??
                        labels.chapterImageLibrary ??
                        labels.materialsHelp ??
                        labels.youDecide,
                      "warning",
                    );
                    setDraft((current) => ({
                      ...current,
                      imageAlt: current.imageAlt || file.name,
                    }));
                    return;
                  }
                  setDraft((current) => ({
                    ...current,
                    imageUrl: data.image_url ?? current.imageUrl,
                    imageAlt: current.imageAlt || file.name,
                  }));
                  onNotice(labels.chapterSaved ?? labels.saved ?? labels.youDecide, "success");
                })
                .catch(() => {
                  onNotice(
                    labels.chapterImageUploadUnavailable ??
                      labels.chapterImageLibrary ??
                      labels.youDecide,
                    "warning",
                  );
                });
            }}
          />
        </label>
        <a
          href={surface === "app" ? "/app/sales-partner/products" : "/platform/sellers/products"}
          className="text-xs font-medium text-[#7C3AED]"
        >
          {labels.chapterImageLibrary ?? labels.openMaterials}
        </a>
        <input
          value={draft.imageUrl}
          onChange={(event) => setDraft((current) => ({ ...current, imageUrl: event.target.value }))}
          placeholder={labels.chapterImageUrl}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        <input
          value={draft.imageAlt}
          onChange={(event) => setDraft((current) => ({ ...current, imageAlt: event.target.value }))}
          placeholder={labels.chapterImageAlt}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        <input
          value={draft.imageCaption}
          onChange={(event) => setDraft((current) => ({ ...current, imageCaption: event.target.value }))}
          placeholder={labels.chapterImageCaption}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        <input
          value={draft.videoUrl}
          onChange={(event) => setDraft((current) => ({ ...current, videoUrl: event.target.value }))}
          placeholder={labels.chapterVideoUrl}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        <input
          value={draft.videoCaption}
          onChange={(event) => setDraft((current) => ({ ...current, videoCaption: event.target.value }))}
          placeholder={labels.chapterVideoCaption}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        <textarea
          value={draft.transcript}
          onChange={(event) => setDraft((current) => ({ ...current, transcript: event.target.value }))}
          placeholder={labels.chapterTranscript}
          className="min-h-[72px] rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap gap-2">
          <input
            value={draft.linkLabel}
            onChange={(event) => setDraft((current) => ({ ...current, linkLabel: event.target.value }))}
            placeholder={labels.chapterLinkLabel}
            className="min-w-[140px] flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <input
            value={draft.linkUrl}
            onChange={(event) => setDraft((current) => ({ ...current, linkUrl: event.target.value }))}
            placeholder={labels.chapterLinkUrl}
            className="min-w-[180px] flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || saving || !draft.title.trim()}
            className="rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            onClick={() => {
              void post({
                action: "upsert",
                module_id: draft.moduleId || undefined,
                title: draft.title.trim(),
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
                if (ok) {
                  onNotice(labels.chapterSaved ?? labels.saved ?? labels.youDecide, "success");
                  setDraft(emptyDraft());
                }
              });
            }}
          >
            {draft.moduleId ? labels.saveChapter ?? labels.saveCourse : labels.addChapter ?? labels.quickActions.createCourse}
          </button>
          {draft.moduleId ? (
            <button
              type="button"
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
              onClick={() => setDraft(emptyDraft())}
            >
              {labels.back}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
