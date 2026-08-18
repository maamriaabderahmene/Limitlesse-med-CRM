'use client';

import { useMemo, useState } from 'react';
import type { WhatsAppTemplate } from '@/types/whatsapp';
import { extractTemplateVars } from '@/lib/utils/template';

interface Props {
  templates: WhatsAppTemplate[];
  audience: Array<{ id: string; name: string; phone: string }>;
  onSend?: (payload: {
    to: string[];
    templateName: string;
    vars: Record<string, string>;
    delayMs: number;
  }) => void | Promise<void>;
}

type Step = 'audience' | 'template' | 'vars' | 'preview' | 'send';

export function CampaignBuilder({ templates, audience, onSend }: Props) {
  const [step, setStep] = useState<Step>('audience');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [vars, setVars] = useState<Record<string, string>>({});
  const [selectedAudience, setSelectedAudience] = useState<string[]>([]);
  const [delayMs, setDelayMs] = useState(2000);
  const [sending, setSending] = useState(false);

  const template = useMemo(
    () => templates.find((t) => t.id === selectedTemplate),
    [templates, selectedTemplate]
  );
  const requiredVars = useMemo(
    () => (template ? extractTemplateVars(template.body) : []),
    [template]
  );

  const previews = useMemo(() => {
    const sample = audience.filter((a) => selectedAudience.includes(a.id)).slice(0, 3);
    return sample.map((a) => ({
      recipient: a.name,
      phone: a.phone,
      body: template
        ? requiredVars.reduce(
            (acc, v) => acc.replace(new RegExp(`\\{\\{${v}\\}\\}`, 'g'), vars[v] || `{{${v}}}`),
            template.body
          )
        : '',
    }));
  }, [audience, selectedAudience, template, requiredVars, vars]);

  const steps: Step[] = ['audience', 'template', 'vars', 'preview', 'send'];

  function toggleAudience(id: string) {
    setSelectedAudience((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleSend() {
    if (!template || selectedAudience.length === 0) return;
    setSending(true);
    try {
      await onSend?.({
        to: selectedAudience,
        templateName: template.name,
        vars,
        delayMs,
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="mb-4 flex gap-2">
        {steps.map((s, i) => (
          <button
            key={s}
            type="button"
            onClick={() => setStep(s)}
            className={`rounded px-3 py-1 text-sm ${
              step === s ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-600'
            }`}
          >
            {i + 1}. {s}
          </button>
        ))}
      </div>

      {step === 'audience' && (
        <div className="space-y-2">
          {audience.map((a) => (
            <label key={a.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selectedAudience.includes(a.id)}
                onChange={() => toggleAudience(a.id)}
              />
              <span>
                {a.name} — {a.phone}
              </span>
            </label>
          ))}
          <button
            type="button"
            className="mt-2 rounded bg-emerald-600 px-4 py-2 text-white"
            onClick={() => setStep('template')}
          >
            Next
          </button>
        </div>
      )}

      {step === 'template' && (
        <div className="space-y-2">
          <select
            className="w-full rounded border border-gray-300 p-2"
            value={selectedTemplate}
            onChange={(e) => setSelectedTemplate(e.target.value)}
          >
            <option value="">Select a template…</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="rounded bg-emerald-600 px-4 py-2 text-white"
            onClick={() => setStep('vars')}
          >
            Next
          </button>
        </div>
      )}

      {step === 'vars' && (
        <div className="space-y-2">
          {requiredVars.length === 0 && <p className="text-sm text-gray-500">No variables required.</p>}
          {requiredVars.map((v) => (
            <div key={v} className="flex flex-col">
              <label className="text-sm font-medium">{v}</label>
              <input
                className="rounded border border-gray-300 p-2"
                value={vars[v] || ''}
                onChange={(e) => setVars((prev) => ({ ...prev, [v]: e.target.value }))}
              />
            </div>
          ))}
          <button
            type="button"
            className="rounded bg-emerald-600 px-4 py-2 text-white"
            onClick={() => setStep('preview')}
          >
            Next
          </button>
        </div>
      )}

      {step === 'preview' && (
        <div className="space-y-2">
          {previews.length === 0 && <p className="text-sm text-gray-500">No recipients selected.</p>}
          {previews.map((p, i) => (
            <div key={i} className="rounded border border-gray-200 p-2 text-sm">
              <strong>{p.recipient}</strong> ({p.phone})
              <p className="whitespace-pre-wrap text-gray-700">{p.body}</p>
            </div>
          ))}
          <button
            type="button"
            className="rounded bg-emerald-600 px-4 py-2 text-white"
            onClick={() => setStep('send')}
          >
            Next
          </button>
        </div>
      )}

      {step === 'send' && (
        <div className="space-y-2">
          <p className="text-sm">Recipients: {selectedAudience.length}</p>
          <label className="flex items-center gap-2 text-sm">
            Delay between messages (ms):
            <input
              type="number"
              className="w-28 rounded border border-gray-300 p-1"
              value={delayMs}
              onChange={(e) => setDelayMs(Number(e.target.value))}
            />
          </label>
          <button
            type="button"
            disabled={sending}
            className="rounded bg-emerald-600 px-4 py-2 text-white disabled:opacity-50"
            onClick={handleSend}
          >
            {sending ? 'Sending…' : 'Send campaign'}
          </button>
        </div>
      )}
    </div>
  );
}

export default CampaignBuilder;
