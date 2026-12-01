-- FitLog V1.0 · 训练组重量单位
-- 每组保留用户录入的原始数值与单位；weight_kg 始终保存换算后的千克值，用于训练量、趋势等统计。
alter table public.workout_sets
  add column if not exists entered_unit text not null default 'kg' check (entered_unit in ('kg', 'lb'));
alter table public.workout_sets
  add column if not exists weight_entered numeric(8,2) check (weight_entered is null or weight_entered >= 0);
-- 旧记录默认按 kg 处理。
update public.workout_sets set weight_entered = weight_kg where weight_entered is null;
