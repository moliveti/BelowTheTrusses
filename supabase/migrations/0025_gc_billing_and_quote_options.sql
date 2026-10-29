-- General-contractor clients, billing modes on quotes, and several quote
-- options per lead. Columns are added only; nothing existing changes.

-- A client that is a general contractor (e.g. Dantzler). Quotes to them are
-- addressed to the contractor, with the homeowner's address as the project site.
alter table clients add column is_general_contractor boolean not null default false;

-- How a residential quote is billed: a flat fee, by the hour, or by the hour
-- up to a not-to-exceed cap.
alter table quotes add column billing_method text not null default 'Fixed Fee'
  check (billing_method in ('Fixed Fee', 'Hourly', 'Hourly with Cap'));
alter table quotes add column fee_cap numeric check (fee_cap is null or fee_cap > 0);
alter table quotes add constraint quotes_cap_needs_amount
  check (billing_method <> 'Hourly with Cap' or fee_cap is not null);

-- A lead can have up to three quotes for different scopes; the label tells
-- them apart (e.g. "Kitchen only"). Blank labels show as Option A / B / C.
alter table quotes add column option_label text;
