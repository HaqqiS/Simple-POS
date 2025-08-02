import { db } from "@/server/db";
import type { NextApiHandler } from "next";

type XenditWebhookBody = {
  event: "payment.succeeded";
  data: {
    id: string;
    amount: number;
    payment_request_id: string;
    reference_id: string;
    status: "SUCCEEDED" | "FAILED";
  };
};

const handler: NextApiHandler = async (req, res) => {
  if (req.method !== "POST") return;

  const headers = req.headers;
  const webHookToken = headers["x-callback-token"];

  if (webHookToken !== process.env.XENDIT_WEBHOOK_TOKEN) {
    return res.status(401);
  }

  const body = req.body as XenditWebhookBody;

  // 1. find order by payment_request_id
  // 2. update order status based on body.data.status
  const order = await db.order.findUnique({
    where: { id: body.data.payment_request_id },
  });

  if (!order) {
    return res.status(404).json({ error: "Order not found" });
  }
  if (body.data.status !== "SUCCEEDED") {
    return res.status(200).json({ message: "Payment not successful" });
  }

  await db.order.update({
    where: { id: order.id },
    data: {
      paidAt: new Date(),
      status: "PROCESSING",
    },
  });

  res.status(200);
};

export default handler;
