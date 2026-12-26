-- Dự báo tới 3 ngày sau ngày phát hành, nên cần thời tiết được báo trước 4 ngày.
ALTER TABLE app.weather_forecasts
  DROP CONSTRAINT weather_forecasts_lead_day_check,
  ADD CONSTRAINT weather_forecasts_lead_day_check CHECK (lead_day BETWEEN 1 AND 4);
