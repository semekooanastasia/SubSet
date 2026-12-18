-- Josla vairs netiek izdomāta datubāzē. Agrāk kolonnai bija noklusējums
-- 'Europe/Riga', tāpēc pieteikums bez joslas tika pieņemts un izskatījās
-- veiksmīgs, lai gan atgādinājums aizietu pēc nepareiza laika. Tagad joslu
-- prasa galapunkts, un bāze to vairs neaizpilda klusējot.
alter table push_subscriptions alter column timezone drop default;
