-- ============================================================================
--  0003_seed.sql — starter data. Safe to edit (prices, plan names).
--  Packages mirror the sample plans on the landing page (src/config/site-data.ts).
-- ============================================================================

insert into public.packages (name, description, duration_days, price, sort_order) values
  ('Monthly',   'Full gym access for 30 days',  30,   5000.00, 1),
  ('Quarterly', 'Full gym access + workout plan for 3 months', 90, 13500.00, 2),
  ('Yearly',    'Best value: full access for a year', 365, 48000.00, 3)
on conflict (name) do nothing;

update public.gym_settings set name = 'FitCore Gym' where id = true;
