// Katalogs ar tarifu plāniem. Plāni ir atsevišķā tabulā, tāpēc tie tiek
// savākti atpakaļ vienā vaicājumā ar `json_agg` — citādi sanāktu viens
// vaicājums par katru pakalpojumu.
export function listCatalog(pool) {
  return pool
    .query(
      `select services.id,
              services.name,
              services.category,
              services.color,
              services.mark,
              services.cancel_url,
              coalesce(
                (select json_agg(
                          json_build_object('label', p.label, 'amount', p.amount, 'cycle', p.cycle)
                          order by p.sort_order
                        )
                   from service_plans p
                  where p.service_id = services.id),
                '[]'::json
              ) as plans
         from services
        order by services.sort_order`,
    )
    .then(({ rows }) =>
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        category: row.category,
        color: row.color,
        mark: row.mark,
        cancelUrl: row.cancel_url,
        // `json_agg` atdod summas kā skaitļus jau no datubāzes, bet caur json
        // tās nenonāk cauri `numeric` pārveidotājam, tāpēc tās tiek pārrēķinātas.
        plans: row.plans.map((plan) => ({ ...plan, amount: Number(plan.amount) })),
      })),
    );
}
