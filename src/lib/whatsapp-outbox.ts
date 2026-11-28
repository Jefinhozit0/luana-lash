import { z } from "zod";

export const WHATSAPP_BUCKET = "whatsapp-pairing";
export const CONFIRMATION_FOLDER = "confirmations";

export const queuedConfirmationSchema = z.object({
  appointmentId: z.string().uuid(),
  startsAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
  phone: z.string().regex(/^55\d{10,11}$/),
  message: z.string().min(1),
});

export type QueuedConfirmation = z.infer<typeof queuedConfirmationSchema>;
