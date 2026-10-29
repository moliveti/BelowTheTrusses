-- The In-Person Design Meeting is quoted in its own "Design Meeting" section,
-- so quote_line_items has to accept it next to the existing sections. Existing
-- rows already use the older names and are unaffected.

alter table quote_line_items drop constraint quote_line_items_section_check;
alter table quote_line_items add constraint quote_line_items_section_check
  check (section in (
    'Design Meeting',
    'Construction Documents',
    'Renderings & Presentations',
    'FFE',
    'Construction Administration',
    'Basic Services'
  ));
