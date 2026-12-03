import { NextResponse } from "next/server";
import { z } from "zod";
import { askFloristAssistant } from "@/lib/services/chat-assistant.service";
import { handleZaloBotQuery } from "@/lib/services/zalo-bot.service";

const schema = z.object({
  tab: z.enum(["assistant", "zalo_bot"]),
  message: z.string().trim().min(1, "Vui lòng nhập nội dung câu hỏi."),
  sessionKey: z.string().trim().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "bot"]),
        text: z.string().trim(),
      }),
    )
    .max(12)
    .optional(),
  productContext: z
    .object({
      id: z.string().optional(),
      name: z.string().optional(),
      price: z.number().optional(),
      categoryName: z.string().optional(),
    })
    .nullable()
    .optional(),
  pageContext: z
    .object({
      pathname: z.string().optional(),
      pageTitle: z.string().optional(),
      cartContext: z
        .object({
          items: z
            .array(
              z.object({
                name: z.string(),
                quantity: z.number(),
                price: z.number(),
              }),
            )
            .optional(),
          subtotal: z.number().optional(),
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message ?? "Tin nhắn không hợp lệ." },
        { status: 400 },
      );
    }

    if (parsed.data.tab === "zalo_bot") {
      const res = await handleZaloBotQuery(parsed.data.message);
      return NextResponse.json(res);
    }

    const res = await askFloristAssistant({
      message: parsed.data.message,
      ...(parsed.data.history ? { history: parsed.data.history } : {}),
      ...(parsed.data.sessionKey ? { sessionKey: parsed.data.sessionKey } : {}),
      ...(parsed.data.productContext !== undefined
        ? {
            productContext: parsed.data.productContext
              ? {
                  ...(parsed.data.productContext.id ? { id: parsed.data.productContext.id } : {}),
                  ...(parsed.data.productContext.name
                    ? { name: parsed.data.productContext.name }
                    : {}),
                  ...(parsed.data.productContext.price !== undefined
                    ? { price: parsed.data.productContext.price }
                    : {}),
                  ...(parsed.data.productContext.categoryName
                    ? { categoryName: parsed.data.productContext.categoryName }
                    : {}),
                }
              : null,
          }
        : {}),
      ...(parsed.data.pageContext
        ? {
            pageContext: {
              ...(parsed.data.pageContext.pathname
                ? { pathname: parsed.data.pageContext.pathname }
                : {}),
              ...(parsed.data.pageContext.pageTitle
                ? { pageTitle: parsed.data.pageContext.pageTitle }
                : {}),
              ...(parsed.data.pageContext.cartContext
                ? {
                    cartContext: {
                      ...(parsed.data.pageContext.cartContext.items
                        ? { items: parsed.data.pageContext.cartContext.items }
                        : {}),
                      ...(parsed.data.pageContext.cartContext.subtotal !== undefined
                        ? { subtotal: parsed.data.pageContext.cartContext.subtotal }
                        : {}),
                    },
                  }
                : {}),
            },
          }
        : {}),
    });
    return NextResponse.json(res);
  } catch {
    return NextResponse.json(
      { reply: "Trợ lý tiệm hoa đang tạm bận, bạn vui lòng gọi hotline 0964 851 720 nhé." },
      { status: 500 },
    );
  }
}
