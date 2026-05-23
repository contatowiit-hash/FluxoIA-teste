export type TransactionType = "income" | "expense";

export type Transaction = {
  id: string;
  title: string;
  amount: number;
  category: string;
  type: TransactionType;
  date: string;
  notes?: string;
};

export type FinancialMetrics = {
  monthlyIncome: number;
  monthlyExpenses: number;
  netProfit: number;
  projectedCashFlow: number;
  expenseRatio: number;
  bestCategory: string;
};

export const categories = [
  "Vendas",
  "Serviços",
  "Delivery",
  "Estoque",
  "Aluguel",
  "Funcionários",
  "Marketing",
  "Taxas",
  "Outros"
];

export const initialTransactions: Transaction[] = [
  {
    id: "1",
    title: "Vendas no balcao",
    amount: 8240,
    category: "Vendas",
    type: "income",
    date: "2026-05-02",
    notes: "Semana com bom movimento no fim de tarde."
  },
  {
    id: "2",
    title: "Reposicao de estoque",
    amount: 2860,
    category: "Estoque",
    type: "expense",
    date: "2026-05-04",
    notes: "Compra de insumos principais."
  },
  {
    id: "3",
    title: "Pedidos por delivery",
    amount: 3950,
    category: "Delivery",
    type: "income",
    date: "2026-05-08",
    notes: "Cupom local teve boa conversao."
  },
  {
    id: "4",
    title: "Aluguel da loja",
    amount: 2100,
    category: "Aluguel",
    type: "expense",
    date: "2026-05-10",
    notes: "Pago em dia."
  },
  {
    id: "5",
    title: "Campanha no bairro",
    amount: 430,
    category: "Marketing",
    type: "expense",
    date: "2026-05-12",
    notes: "Impulsionamento para raio de 3 km."
  },
  {
    id: "6",
    title: "Encomendas especiais",
    amount: 1870,
    category: "Serviços",
    type: "income",
    date: "2026-05-16",
    notes: "Clientes recorrentes."
  }
];

export function currency(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0
  }).format(value);
}

export function calculateMetrics(transactions: Transaction[]): FinancialMetrics {
  const monthlyIncome = transactions
    .filter((transaction) => transaction.type === "income")
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  const monthlyExpenses = transactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  const totalsByCategory = transactions.reduce<Record<string, number>>(
    (acc, transaction) => {
      acc[transaction.category] = (acc[transaction.category] ?? 0) + transaction.amount;
      return acc;
    },
    {}
  );

  const bestCategory =
    Object.entries(totalsByCategory).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Sem categoria";

  const netProfit = monthlyIncome - monthlyExpenses;
  const expenseRatio = monthlyIncome > 0 ? monthlyExpenses / monthlyIncome : 0;

  return {
    monthlyIncome,
    monthlyExpenses,
    netProfit,
    projectedCashFlow: netProfit * 1.18,
    expenseRatio,
    bestCategory
  };
}

export function buildDailySeries(transactions: Transaction[]) {
  const grouped = transactions.reduce<Record<string, { income: number; expense: number }>>(
    (acc, transaction) => {
      const key = transaction.date.slice(5);
      acc[key] = acc[key] ?? { income: 0, expense: 0 };
      acc[key][transaction.type] += transaction.amount;
      return acc;
    },
    {}
  );

  return Object.entries(grouped)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, values]) => ({
      date,
      ...values
    }));
}

export function buildLocalInsight(transactions: Transaction[], metrics: FinancialMetrics) {
  const topExpense = transactions
    .filter((transaction) => transaction.type === "expense")
    .sort((a, b) => b.amount - a.amount)[0];

  if (metrics.netProfit < 0) {
    return "Seu caixa está negativo neste mês. Priorize receber valores em aberto, reduza compras não urgentes e acompanhe as despesas diariamente até voltar ao azul.";
  }

  if (metrics.expenseRatio > 0.65) {
    return `O negócio está vendendo, mas as despesas já consomem ${Math.round(
      metrics.expenseRatio * 100
    )}% das entradas. Revise principalmente ${topExpense?.category ?? "os maiores gastos"} antes de aumentar novas compras.`;
  }

  return `O mês está saudável: lucro de ${currency(
    metrics.netProfit
  )} e maior movimento em ${metrics.bestCategory}. Separe parte do caixa para estoque e mantenha uma reserva para dias fracos.`;
}
