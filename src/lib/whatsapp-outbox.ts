import { z } from "zod";

export const WHATSAPP_BUCKET = "whatsapp-pairing";
export const APPOINTMENT_MESSAGES_FOLDER = "confirmations";

export const queuedAppointmentMessageSchema = z.object({
  event: z.enum(["confirmation", "cancellation", "reschedule", "deposit_pending"]).default("confirmation"),
  appointmentId: z.string().uuid(),
  startsAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
  phone: z.string().regex(/^55\d{10,11}$/),
  message: z.string().min(1),
});

export type QueuedAppointmentMessage = z.infer<typeof queuedAppointmentMessageSchema>;
