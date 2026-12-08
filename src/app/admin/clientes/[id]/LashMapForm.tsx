"use client";

import { useRef, useState } from "react";
import ActionForm from "@/components/ActionForm";
import { eyeLabels, mapFields, zoneLabels, type LashMap } from "./lash-map";
import { saveLashMap } from "./lash-actions";

const eyes = ["right", "left"] as const;
const zones = zoneLabels.map((label, index) => ({ label, index }));
const mirroredZones = [...zones].reverse();
const fields = ["effect", "curl", "thickness"] as const;
const lashZones = [
  "M24 62 Q14 54 12 43 M35 56 Q23 44 22 34 M47 50 Q36 38 34 27",
  "M69 42 Q59 29 57 18 M82 38 Q72 24 71 13 M96 35 Q89 21 88 11",
  "M120 32 Q114 17 115 7 M135 32 Q131 16 134 6 M150 33 Q148 17 152 8",
  "M171 36 Q173 22 180 13 M186 40 Q189 27 196 19 M201 45 Q205 34 213 27",
  "M222 53 Q227 44 234 39 M233 59 Q240 51 246 48 M245 66 Q251 61 256 59",
];

export default function LashMapForm({ customerId, initialMap }: { customerId: string; initialMap?: LashMap }) {
  const [selected, setSelected] = useState<{ eye: (typeof eyes)[number]; index: number }>({ eye: "right", index: 2 });
  const lengthInput = useRef<HTMLInputElement>(null);
  const [mapping, setMapping] = useState<LashMap>(initialMap ?? {
    right: zones.map(() => ""),
    left: zones.map(() => ""),
    effect: "",
    curl: "",
    thickness: "",
  });

  return (
    <ActionForm action={saveLashMap.bind(null, customerId)} submitLabel="Salvar mapa">
      <p className="mb-4 text-sm text-muted">Toque nos cílios para editar o comprimento de cada zona. Vista de frente para a cliente.</p>
      <div className="grid gap-5 lg:grid-cols-2">
        {eyes.map((eye) => (
          <fieldset key={eye} className="min-w-0">
            <legend className="mb-2 font-medium">{eyeLabels[eye]}</legend>
            <div className="relative mx-auto grid max-w-88 grid-cols-5">
              <svg aria-hidden="true" viewBox="0 0 264 103" className={`pointer-events-none col-span-5 col-start-1 row-start-1 w-full self-start ${eye === "left" ? "-scale-x-100" : ""}`}>
                <defs>
                  <clipPath id={`lash-iris-${eye}`}>
                    <path d="M11 70 Q136 -9 254 72 Q153 130 11 70Z" />
                  </clipPath>
                </defs>
                <g fill="none" stroke="currentColor" strokeWidth="1.6" className="text-muted">
                  <g clipPath={`url(#lash-iris-${eye})`}>
                    <circle cx="136" cy="62" r="29" className="fill-lilac/10" />
                    <circle cx="136" cy="62" r="11" className="fill-lilac/55 stroke-none" />
                  </g>
                  <path d="M11 70 Q153 130 254 72" />
                  <path d="M11 70 Q136 -9 254 72" className="text-lilac" strokeWidth="2.4" strokeLinecap="round" />
                  {lashZones.map((path, position) => (
                    <path
                      key={path}
                      d={path}
                      strokeLinecap="round"
                      strokeWidth={selected.eye === eye && selected.index === 4 - position ? 3 : 1.8}
                      className={selected.eye === eye && selected.index === 4 - position ? "text-lilac-soft" : "text-lilac/65"}
                    />
                  ))}
                </g>
              </svg>
              {(eye === "right" ? mirroredZones : zones).map(({ label, index }, column) => {
                const value = mapping[eye][index];
                const active = selected.eye === eye && selected.index === index;
                return (
                  <button
                    key={index}
                    type="button"
                    aria-label={`${eyeLabels[eye]}, ${label}, ${value ? `${value.replace(".", ",")} mm` : "sem medida"}`}
                    aria-pressed={active}
                    style={{ gridColumn: column + 1 }}
                    className={`relative row-start-1 flex min-w-0 flex-col items-center border-b pb-2 text-xs focus-visible:outline-2 focus-visible:outline-lilac ${active ? "border-lilac bg-lilac/10 text-lilac-soft" : "border-transparent text-muted hover:bg-lilac/10 hover:text-lilac-soft"}`}
                    onClick={() => {
                      setSelected({ eye, index });
                      requestAnimationFrame(() => {
                        lengthInput.current?.focus();
                        lengthInput.current?.select();
                      });
                    }}
                  >
                    <span aria-hidden="true" className="aspect-[264/515] w-full" />
                    <span className="font-semibold tabular-nums">{value ? `${value.replace(".", ",")} mm` : "—"}</span>
                    <span className="mt-1 leading-tight">{label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
      {eyes.flatMap((eye) => zones.map(({ index }) => (
        <input key={`${eye}-${index}`} type="hidden" name={`${eye}-${index}`} value={mapping[eye][index]} />
      )))}
      <label className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-line py-3">
        <span className="grow text-sm">
          {eyeLabels[selected.eye]} · {zoneLabels[selected.index]}
        </span>
        <span className="flex items-center gap-2 text-sm text-muted">
          <input
            ref={lengthInput}
            aria-label={`Comprimento em milímetros, ${eyeLabels[selected.eye]}, ${zoneLabels[selected.index]}`}
            className="input !w-20 text-center tabular-nums"
            inputMode="decimal"
            maxLength={4}
            placeholder="—"
            value={mapping[selected.eye][selected.index].replace(".", ",")}
            onChange={(event) => {
              const value = event.target.value.replace(",", ".");
              setMapping((current) => ({
                ...current,
                [selected.eye]: current[selected.eye].map((length, index) => index === selected.index ? value : length),
              }));
            }}
          />
          mm
        </span>
      </label>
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
