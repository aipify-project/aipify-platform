"use client";

import { useEffect, useState } from "react";
import { AipifyAlert } from "@/components/partners-portal/design/AipifyAlert";
import type { AcademyCourse, AcademyStudioLabels } from "@/lib/academy-studio";

type Props = {
  course: AcademyCourse;
  labels: AcademyStudioLabels;
  surface: string;
  busy: boolean;
  onCenter: (center: unknown) => void;
  onNotice: (notice: string, tone?: "success" | "error" | "warning" | "info") => void;
  onDirtyChange?: (dirty: boolean) => void;
};

export function AcademyStudioCoverEditor({
  course,
  labels,
  surface,
  busy,
  onCenter,
  onNotice,
  onDirtyChange,
}: Props) {
  const [coverUrl, setCoverUrl] = useState(course.cover_url ?? "");
  const [coverAlt, setCoverAlt] = useState(course.cover_alt ?? "");
  const [coverCaption, setCoverCaption] = useState(course.cover_caption ?? "");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [storagePending, setStoragePending] = useState(false);

  const dirty =
    coverUrl !== (course.cover_url ?? "") ||
    coverAlt !== (course.cover_alt ?? "") ||
    coverCaption !== (course.cover_caption ?? "");

  useEffect(() => {
    setCoverUrl(course.cover_url ?? "");
    setCoverAlt(course.cover_alt ?? "");
    setCoverCaption(course.cover_caption ?? "");
  }, [course.cover_alt, course.cover_caption, course.cover_url, course.id]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const saveCover = async (nextUrl: string | null) => {
    setSaving(true);
    try {
      const res = await fetch("/api/academy-studio/cover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          surface,
          course_id: course.id,
          cover_url: nextUrl,
          cover_alt: coverAlt,
          cover_caption: coverCaption,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        pending?: boolean;
        center?: unknown;
      };
      if (!res.ok) {
        const pending = data.error === "cover_storage_pending" || data.pending === true;
        setStoragePending(pending);
        onNotice(
          pending
            ? labels.coverStoragePending ?? labels.saveFailed ?? labels.youDecide
            : labels.coverSaveFailed ?? labels.saveFailed ?? labels.youDecide,
          pending ? "warning" : "error",
        );
        return false;
      }
      setStoragePending(false);
      if (data.center) onCenter(data.center);
      setCoverUrl(nextUrl ?? "");
      onNotice(labels.coverSaved ?? labels.saved ?? labels.youDecide, "success");
      return true;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-900">{labels.courseCover ?? labels.table.title}</h3>
      <p className="text-xs text-gray-600">{labels.courseCoverHelp ?? labels.materialsHelp}</p>
      {storagePending ? (
        <AipifyAlert tone="warning">{labels.coverStoragePending ?? labels.saveFailed}</AipifyAlert>
      ) : null}
      {coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- studio cover preview uses authorized media URL
        <img
          src={coverUrl}
          alt={coverAlt || course.title}
          className="aspect-video w-full rounded-xl object-cover"
        />
      ) : (
        <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-[#F0EAFE] text-sm text-[#5B21B6]">
          {labels.courseCoverEmpty ?? labels.materialsEmpty}
        </div>
      )}
      {coverCaption.trim() ? <p className="text-xs text-gray-600">{coverCaption}</p> : null}
      <label className="flex flex-col gap-1 text-sm text-gray-700">
        <span>{labels.courseCoverUpload ?? labels.chapterImageUpload}</span>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy || uploading || saving}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            const form = new FormData();
            form.set("surface", surface);
            form.set("course_id", course.id);
            form.set("file", file);
            setUploading(true);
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
                setCoverUrl(data.image_url);
                onNotice(labels.coverUploaded ?? labels.saved ?? labels.youDecide, "info");
              })
              .catch(() => {
                onNotice(labels.chapterImageUploadUnavailable ?? labels.saveFailed ?? labels.youDecide, "error");
              })
              .finally(() => setUploading(false));
          }}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-gray-700">
        <span>{labels.courseCoverUrl ?? labels.chapterImageUrl}</span>
        <input
          value={coverUrl}
          onChange={(event) => setCoverUrl(event.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-gray-700">
        <span>{labels.courseCoverAlt ?? labels.chapterImageAlt}</span>
        <input
          value={coverAlt}
          onChange={(event) => setCoverAlt(event.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-gray-700">
        <span>{labels.courseCoverCaption ?? labels.chapterImageCaption}</span>
        <input
          value={coverCaption}
          onChange={(event) => setCoverCaption(event.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
      </label>
      {dirty ? (
        <AipifyAlert tone="info">{labels.unsavedChangesTitle ?? labels.unsavedChangesConfirm}</AipifyAlert>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || uploading || saving || !coverUrl.trim()}
          className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          onClick={() => void saveCover(coverUrl.trim())}
        >
          {course.cover_url
            ? labels.courseCoverReplace ?? labels.courseCoverSave ?? labels.saveCourse
            : labels.courseCoverSave ?? labels.saveCourse}
        </button>
        <button
          type="button"
          disabled={busy || uploading || saving || !course.cover_url}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm disabled:opacity-50"
          onClick={() => void saveCover(null)}
        >
          {labels.courseCoverRemove ?? labels.removeChapter}
        </button>
      </div>
      {uploading ? <AipifyAlert tone="info">{labels.coverUploading ?? labels.loading}</AipifyAlert> : null}
    </div>
  );
}
