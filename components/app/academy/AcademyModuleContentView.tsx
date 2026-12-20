"use client";

import {
  academyModuleHasContent,
  parseAcademyModuleContent,
} from "@/lib/academy-studio/module-content";

type Props = {
  content: unknown;
  emptyLabel: string;
  transcriptLabel?: string;
  filesLabel?: string;
  linksLabel?: string;
};

export function AcademyModuleContentView({
  content,
  emptyLabel,
  transcriptLabel,
  filesLabel,
  linksLabel,
}: Props) {
  const parsed = parseAcademyModuleContent(content);
  if (!academyModuleHasContent(parsed)) {
    return <p className="mt-4 text-sm text-amber-800">{emptyLabel}</p>;
  }

  return (
    <div className="mt-4 space-y-4">
      {parsed.body.trim() ? (
        <div className="whitespace-pre-wrap rounded-xl border border-gray-100 bg-gray-50 p-4 text-sm leading-6 text-gray-800">
          {parsed.body}
        </div>
      ) : null}
      {parsed.image_url ? (
        <figure className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={parsed.image_url}
            alt={parsed.image_alt || parsed.image_caption || ""}
            className="max-h-96 w-full rounded-xl border border-gray-100 object-contain"
          />
          {parsed.image_caption ? (
            <figcaption className="text-xs text-gray-600">{parsed.image_caption}</figcaption>
          ) : null}
        </figure>
      ) : null}
      {parsed.video_url ? (
        <div className="space-y-2">
          {/\.(mp4|webm|ogg)(\?|$)/i.test(parsed.video_url) ? (
            <video controls className="w-full rounded-xl border border-gray-100" src={parsed.video_url}>
              {parsed.video_caption}
            </video>
          ) : (
            <a
              href={parsed.video_url}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-[#7C3AED]"
            >
              {parsed.video_caption || parsed.video_url}
            </a>
          )}
          {parsed.video_caption && /\.(mp4|webm|ogg)(\?|$)/i.test(parsed.video_url) ? (
            <p className="text-xs text-gray-600">{parsed.video_caption}</p>
          ) : null}
        </div>
      ) : null}
      {parsed.transcript.trim() ? (
        <div>
          {transcriptLabel ? <h3 className="text-sm font-medium text-gray-900">{transcriptLabel}</h3> : null}
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-800">{parsed.transcript}</p>
        </div>
      ) : null}
      {parsed.links.length > 0 ? (
        <div>
          {linksLabel ? <h3 className="text-sm font-medium text-gray-900">{linksLabel}</h3> : null}
          <ul className="mt-2 space-y-1">
            {parsed.links.map((link) => (
              <li key={link.href}>
                <a href={link.href} target="_blank" rel="noreferrer" className="text-sm font-medium text-[#7C3AED]">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {parsed.files.length > 0 ? (
        <div>
          {filesLabel ? <h3 className="text-sm font-medium text-gray-900">{filesLabel}</h3> : null}
          <ul className="mt-2 space-y-1">
            {parsed.files.map((file) => (
              <li key={file.href}>
                <a href={file.href} target="_blank" rel="noreferrer" className="text-sm font-medium text-[#7C3AED]">
                  {file.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
