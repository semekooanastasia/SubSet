-- Kataloga sākotnējie dati. Tie paši pakalpojumi, kas testa serverī
-- (`mock-server/data.js`), lai lietotne pēc pārslēgšanās izskatās tāpat.
-- Migrācija ir atkārtojama: `on conflict` ļauj to palaist arī uz esošas bāzes.

insert into services (id, name, category, color, mark, cancel_url, sort_order) values
  ('netflix', 'Netflix', 'Entertainment', '#E50914', 'N', 'https://www.netflix.com/cancelplan', 0),
  ('spotify', 'Spotify', 'Music', '#1DB954', 'S', 'https://www.spotify.com/account/subscription/', 1),
  ('youtube', 'YouTube Premium', 'Entertainment', '#FF0000', '▶', 'https://www.youtube.com/paid_memberships', 2),
  ('icloud', 'iCloud+', 'Other', '#0A84FF', '☁', 'https://support.apple.com/lv-lv/HT202039', 3),
  ('disney', 'Disney+', 'Entertainment', '#113CCF', 'D+', 'https://www.disneyplus.com/account/subscription', 4),
  ('duolingo', 'Duolingo', 'Education', '#58CC02', 'D', 'https://www.duolingo.com/settings/subscription', 5),
  ('chatgpt', 'ChatGPT Plus', 'Work', '#10A37F', '✦', 'https://chatgpt.com/#settings/Subscription', 6),
  ('wolt', 'Wolt+', 'Other', '#009DE0', 'W', 'https://wolt.com/lv/me/subscriptions', 7),
  ('applemusic', 'Apple Music', 'Music', '#FA243C', '♪', 'https://support.apple.com/lv-lv/HT202039', 8)
on conflict (id) do update set
  name       = excluded.name,
  category   = excluded.category,
  color      = excluded.color,
  mark       = excluded.mark,
  cancel_url = excluded.cancel_url,
  sort_order = excluded.sort_order;

insert into service_plans (service_id, label, amount, cycle, sort_order) values
  ('netflix', 'Standard with ads', 5.99, 'monthly', 0),
  ('netflix', 'Standard', 13.99, 'monthly', 1),
  ('netflix', 'Premium', 19.99, 'monthly', 2),
  ('spotify', 'Student', 7.99, 'monthly', 0),
  ('spotify', 'Premium', 10.99, 'monthly', 1),
  ('spotify', 'Family', 17.99, 'monthly', 2),
  ('youtube', 'Individual', 11.99, 'monthly', 0),
  ('youtube', 'Family', 25.99, 'monthly', 1),
  ('icloud', '50 GB', 0.99, 'monthly', 0),
  ('icloud', '200 GB', 2.99, 'monthly', 1),
  ('icloud', '2 TB', 9.99, 'monthly', 2),
  ('disney', 'Standard', 5.99, 'monthly', 0),
  ('disney', 'Premium', 11.99, 'monthly', 1),
  ('duolingo', 'Super', 12.99, 'monthly', 0),
  ('duolingo', 'Super yearly', 59.99, 'yearly', 1),
  ('chatgpt', 'Plus', 22.99, 'monthly', 0),
  ('wolt', 'Monthly plan', 4.99, 'monthly', 0),
  ('wolt', 'Yearly plan', 49.00, 'yearly', 1),
  ('applemusic', 'Student', 5.99, 'monthly', 0),
  ('applemusic', 'Individual', 10.99, 'monthly', 1);
