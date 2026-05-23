import OpenAI from "openai";
import { NextResponse } from "next/server";
import { buildLocalInsight, calculateMetrics, type Transaction } from "@/lib/finance";

export async function POST(request: Request) {
  const { transactions } = (await request.json()) as { transactions: Transaction[] };
  const metrics = calculateMetrics(transactions);

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({
      source: "local",
      summary: buildLocalInsight(transactions, metrics),
      actions: [
        "Registrar toda venda e despesa no mesmo dia.",
        "Separar os gastos fixos dos gastos variaveis.",
        "Reservar uma parte do lucro para compras de estoque."
      ]
    });
  }

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "Voce e um consultor financeiro para pequenos comercios locais. Responda em portugues simples, direto e sem termos tecnicos."
      },
      {
        role: "user",
        content: JSON.stringify({
          metrics,
          transactions
        })
      }
    ],
    response_format: {
      type: "json_object"
    },
    temperature: 0.4
  });

  const content = completion.choices[0]?.message.content;

  try {
    return NextResponse.json(JSON.parse(content ?? "{}"));
  } catch {
    return NextResponse.json({
      source: "openai",
      summary: content ?? buildLocalInsight(transactions, metrics),
      actions: []
    });
  }
}
