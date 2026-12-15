import * as z from 'zod/v4';

export const AssetId = z.string().regex(/^A-[0-9]{1,12}$/).max(14)
  .refine(v => !/[\r\n]/.test(v));
export const Input = z.strictObject({ assetId: AssetId });
const Status = z.enum(['OPEN', 'ASSIGNED']);
const TicketId = z.string().min(1).max(64);
export const Output = z.strictObject({
  assetId: AssetId,
  tickets: z.array(z.strictObject({ ticketId: TicketId, status: Status })).max(50),
  complete: z.boolean()
});
export const Upstream = z.object({
  assetId: AssetId,
  tickets: z.array(z.object({ assetId: AssetId, ticketId: TicketId, status: Status })).max(50),
  complete: z.boolean()
});
export type OutputData = z.infer<typeof Output>;
export const AssetOutput = z.strictObject({assetId: AssetId, label:z.string().min(1).max(120)});
export const InspectionOutput = z.strictObject({
  asset:AssetOutput,
  activeTickets:z.discriminatedUnion('state',[
    z.strictObject({state:z.literal('available'),value:Output}),
    z.strictObject({state:z.literal('unavailable'),code:z.literal('SERVICE_UNAVAILABLE')})
  ])
});
