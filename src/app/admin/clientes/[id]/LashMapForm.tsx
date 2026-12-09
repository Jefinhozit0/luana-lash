"use client";

import { useRef, useState } from "react";
import ActionForm from "@/components/ActionForm";
import { eyeLabels, mapFields, zoneLabels, type LashMap } from "./lash-map";
import { saveLashMap } from "./lash-actions";

const eyes = ["right", "left"] as const;
const zones = zoneLabels.map((label, index) => ({ label, index }));
const mirroredZones = [...zones].reverse();
const fields = ["effect", "curl", "thickness"] as const;
function positiveMeasure(value: string | undefined) {
  const normalized = value?.trim().replace(",", ".");
  if (!normalized || !/^\d+(?:\.\d+)?$/.test(normalized)) return 0;
  const measure = Number(normalized);
  return Number.isFinite(measure) ? measure : 0;
}

function lashStyle({ effect, curl, thickness }: LashMap) {
  const model = effect.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const gauge = positiveMeasure(thickness.replace(/\s*mm$/i, ""));
  const fox = /gatinh|fox/.test(model);
  const open = /boneca|doll|olho aberto/.test(model);
  const curlCode = curl.trim().toUpperCase();
  return {
    gauge,
    branches: /mega/.test(model) ? 5 : /egipci|russo/.test(model) ? 3 : /brasileir/.test(model) ? 2 : 1,
    silhouette: fox ? [1.25, 1.16, 1, 0.83, 0.62] : open ? [0.82, 1.08, 1.25, 1, 0.67] : [0.92, 1.08, 1.05, 0.84, 0.63],
    outward: fox ? 0.24 : 0,
    lift: curlCode === "D" || curlCode === "DD" ? 1.15 : curlCode === "J" || curlCode === "B" ? 0.85 : 1,
  };
}

function LashZone({ position, length, style }: { position: number; length: number; style: ReturnType<typeof lashStyle> }) {
  const configured = length > 0 || style.gauge > 0 || style.branches > 1;
  const roots = configured ? 8 : 4;
  const branches = configured ? style.branches : 1;
  const width = style.gauge ? Math.min(2.5, 0.55 + style.gauge * 10) : 1.1;
  const height = length > 0
    ? Math.min(52, 6 + length * 2.4)
    : (configured ? 27 : 18) * style.silhouette[position];

  return Array.from({ length: roots * branches }, (_, fiber) => {
    const root = Math.floor(fiber / branches);
    const branch = fiber % branches;
    const t = (position + (root + 0.65) / (roots + 0.3)) / zones.length;
    const x = 11 * (1 - t) ** 2 + 272 * t * (1 - t) + 254 * t ** 2;
    const y = 70 * (1 - t) ** 2 - 18 * t * (1 - t) + 72 * t ** 2;
    const reach = height * style.lift * (0.9 + (root % 3) * 0.05);
    const spread = (branch - (branches - 1) / 2) * 0.105;
    const slant = (t - 0.5) * 1.35 - style.outward;
    const tipX = x + reach * (slant + spread);
    const tipY = y - reach * (1 - Math.abs(slant) * 0.25);
    const bendX = x + (tipX - x) * 0.28;
    const bendY = y - reach * 0.58;

    return (
      <path
        key={fiber}
        d={`M${x - width / 2} ${y} Q${bendX - width / 2} ${bendY} ${tipX} ${tipY} Q${bendX + width / 2} ${bendY} ${x + width / 2} ${y} Z`}
      />
    );
  });
}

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
  const previewStyle = lashStyle(mapping);

  return (
    <ActionForm action={saveLashMap.bind(null, customerId)} submitLabel="Salvar mapa">
      <p className="mb-4 text-sm text-muted">Toque nos cílios para editar o comprimento de cada zona. A prévia ilustrativa acompanha as medidas, o efeito e a curvatura.</p>
      <div className="grid gap-5 lg:grid-cols-2">
        {eyes.map((eye) => (
          <fieldset key={eye} className="min-w-0">
            <legend className="mb-2 font-medium">{eyeLabels[eye]}</legend>
            <div className="relative mx-auto grid max-w-88 grid-cols-5">
              <svg aria-hidden="true" viewBox="-28 -32 320 135" className={`pointer-events-none col-span-5 col-start-1 row-start-1 w-full self-start ${eye === "left" ? "-scale-x-100" : ""}`}>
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
                </g>
                {mirroredZones.map(({ index }, position) => (
                  <g
                    key={index}
                    fill="currentColor"
                    className={selected.eye === eye && selected.index === index ? "text-lilac-soft" : "text-lilac"}
                  >
                    <LashZone position={position} length={positiveMeasure(mapping[eye][index])} style={previewStyle} />
                  </g>
                ))}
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
                    <span aria-hidden="true" className="aspect-[320/675] w-full" />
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
