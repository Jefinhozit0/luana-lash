"use client";

import { useState } from "react";
import ActionForm from "@/components/ActionForm";
import { eyeLabels, mapFields, zoneLabels, type LashMap } from "./lash-map";
import { saveLashMap } from "./lash-actions";

const eyes = ["right", "left"] as const;
const zones = zoneLabels.map((label, index) => ({ label, index }));
const mirroredZones = [...zones].reverse();
const fields = ["effect", "curl", "thickness"] as const;

export default function LashMapForm({ customerId, initialMap }: { customerId: string; initialMap?: LashMap }) {
  const [mapping, setMapping] = useState<LashMap>(initialMap ?? {
    right: zones.map(() => ""),
    left: zones.map(() => ""),
    effect: "",
    curl: "",
    thickness: "",
  });

  return (
    <ActionForm action={saveLashMap.bind(null, customerId)} submitLabel="Salvar mapa">
      <p className="mb-4 text-sm text-muted">Comprimento em milímetros por zona, visto de frente para a cliente.</p>
      <div className="grid gap-5 lg:grid-cols-2">
        {eyes.map((eye) => (
          <fieldset key={eye} className="min-w-0">
            <legend className="mb-2 font-medium">{eyeLabels[eye]}</legend>
            <div className="grid grid-cols-5 gap-1.5 border-t border-lilac/40 pt-2 sm:gap-2">
              {(eye === "right" ? mirroredZones : zones).map(({ label, index }) => (
                <label key={index} className="flex min-w-0 flex-col gap-2 text-center text-xs text-muted">
                  <span className="flex min-h-8 items-center justify-center">{label}</span>
                  <input
                    aria-label={`${eyeLabels[eye]}, ${label}, comprimento em milímetros`}
                    className="input !px-0.5 text-center tabular-nums"
                    name={`${eye}-${index}`}
                    inputMode="decimal"
                    maxLength={4}
                    placeholder="—"
                    value={mapping[eye][index]}
                    onChange={(event) => {
                      const value = event.target.value.replace(",", ".");
                      setMapping((current) => ({
                        ...current,
                        [eye]: current[eye].map((length, position) => position === index ? value : length),
                      }));
                    }}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {fields.map((field) => (
          <label key={field}>
            <span className="label">{mapFields[field].label}</span>
            <input
              className="input"
              name={field}
              maxLength={80}
              placeholder={mapFields[field].placeholder}
              value={mapping[field]}
              onChange={(event) => setMapping({ ...mapping, [field]: event.target.value })}
            />
          </label>
        ))}
      </div>
    </ActionForm>
  );
}
