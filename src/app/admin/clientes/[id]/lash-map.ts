import { z } from "zod";

export const zoneLabels = ["Interno", "Meio interno", "Centro", "Meio externo", "Externo"] as const;
export const eyeLabels = { right: "Olho direito", left: "Olho esquerdo" } as const;
export const mapFields = {
  effect: { label: "Efeito", placeholder: "Ex. gatinho" },
  curl: { label: "Curvatura", placeholder: "Ex. C ou D" },
  thickness: { label: "Espessura (mm)", placeholder: "Ex. 0,07" },
} as const;

const lengths = z.array(z.string().regex(/^(?:[0-9]|[1-2][0-9])(?:\.[0-9])?$|^$/)
  .refine((value) => value === "" || Number(value) > 0)).length(zoneLabels.length);
const shortText = z.string().trim().max(80);

export const lashMapSchema = z.object({
  right: lengths,
  left: lengths,
  effect: shortText,
  curl: shortText,
  thickness: shortText,
});

export type LashMap = z.infer<typeof lashMapSchema>;
