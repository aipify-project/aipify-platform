"use client";

import { Ban, CheckCircle2, Clock3, Info } from "lucide-react";
import {
  listIntelligencePolicyEnforcementGates,
  mapGateStateToStatusKind,
  type IntelligencePolicyGateState,
} from "@/lib/platform/intelligence-policy-contract";
import { getAipifyStatusPresentation } from "@/lib/design/status-system";

type PlatformIntelligenceSettingsPanelProps = {
  labels: {
    title: string;
    subtitle: string;
    levels: {
      title: string;
      internal: { title: string; description: string };
      pilot: { title: string; description: string };
      customer: { title: string; description: string };
      enterprise: { title: string; description: string };
      global: { title: string; description: string };
    };
    privacy: {
      title: string;
      neverLearn: string;
      onlyLearn: string;
      neverItems: string[];
      onlyItems: string[];
    };
    tenantIsolation: {
      title: string;
      description: string;
    };
    publicTrust: {
      title: string;
      description: string;
    };
    enforcement: {
      title: string;
      summary: string;
      items: string[];
      gapNote: string;
      statusTitle: string;
      states: Record<IntelligencePolicyGateState, string>;
      gateLabels: Record<string, string>;
    };
  };
};

function GateStatusChip({
  state,
  label,
}: {
  state: IntelligencePolicyGateState;
  label: string;
}) {
  const kind = mapGateStateToStatusKind(state);
  const presentation = getAipifyStatusPresentation(kind);
  const Icon =
    kind === "verified"
      ? CheckCircle2
      : kind === "waiting"
        ? Clock3
        : kind === "not_allowed"
          ? Ban
          : Info;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${presentation.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export default function PlatformIntelligenceSettingsPanel({
  labels,
}: PlatformIntelligenceSettingsPanelProps) {
  const gates = listIntelligencePolicyEnforcementGates();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{labels.title}</h1>
        <p className="mt-2 text-sm text-gray-600">{labels.subtitle}</p>
      </div>

      <section className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 shadow-sm">
        <h2 className="text-lg font-semibold text-amber-950">{labels.enforcement.title}</h2>
        <p className="mt-2 text-sm text-amber-950">{labels.enforcement.summary}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-amber-950/90">
          {labels.enforcement.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs font-medium text-amber-900">{labels.enforcement.gapNote}</p>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">{labels.enforcement.statusTitle}</h2>
        <ul className="mt-4 space-y-3">
          {gates.map((gate) => (
            <li
              key={gate.id}
              className="flex flex-col gap-2 rounded-xl border border-gray-100 bg-gray-50/60 px-4 py-3 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">
                  {labels.enforcement.gateLabels[gate.id] ?? gate.id}
                </p>
                <p className="mt-1 text-xs text-gray-600">{gate.detail}</p>
              </div>
              <GateStatusChip state={gate.state} label={labels.enforcement.states[gate.state]} />
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">{labels.levels.title}</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {(["internal", "pilot", "customer", "enterprise", "global"] as const).map((level) => (
            <article key={level} className="rounded-xl border border-gray-100 bg-gray-50/50 p-4">
              <h3 className="font-semibold text-gray-900">{labels.levels[level].title}</h3>
              <p className="mt-2 text-sm text-gray-600">{labels.levels[level].description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">{labels.tenantIsolation.title}</h2>
        <p className="mt-2 text-sm text-gray-600">{labels.tenantIsolation.description}</p>
      </section>

      <section className="rounded-2xl border border-violet-100 bg-violet-50/30 p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">{labels.publicTrust.title}</h2>
        <p className="mt-3 text-sm leading-relaxed text-gray-700">{labels.publicTrust.description}</p>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-rose-100 bg-rose-50/40 p-6">
          <h2 className="text-lg font-semibold text-rose-900">{labels.privacy.neverLearn}</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-rose-900/90">
            {labels.privacy.neverItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
        <article className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-6">
          <h2 className="text-lg font-semibold text-emerald-900">{labels.privacy.onlyLearn}</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-emerald-900/90">
            {labels.privacy.onlyItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
      </section>
    </div>
  );
}
