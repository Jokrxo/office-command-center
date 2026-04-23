
INSERT INTO public.queries (client_name, client_contact, category, priority, status, description, escalated, created_at, resolved_at)
VALUES
  ('Vukuzakhe Holdings', '0319086005', 'Billing', 'high', 'in_progress', 'Disputed October invoice - requesting itemised breakdown.', false, now() - interval '2 days', NULL),
  ('Amahle Trading', '0823344556', 'Technical', 'critical', 'new', 'Unable to access SharePoint folder for Project Perseus.', true, now() - interval '4 hours', NULL),
  ('Lusanda Logistics', '0117788990', 'Service Request', 'medium', 'waiting_on_client', 'Awaiting signed SLA addendum for Q1 2026.', false, now() - interval '5 days', NULL),
  ('Thabani Transport', '0312349087', 'Account', 'low', 'resolved', 'Updated billing address.', false, now() - interval '8 days', now() - interval '6 days'),
  ('Sipho Construction', '0739911223', 'Complaint', 'high', 'in_progress', 'Late delivery of Richards Bay event materials.', true, now() - interval '1 day', NULL),
  ('Nomsa Consulting', '0825551122', 'General', 'low', 'closed', 'General enquiry about service offerings.', false, now() - interval '14 days', now() - interval '13 days'),
  ('Bongani Foods', '0114567890', 'Technical', 'medium', 'new', 'Email signatures not rendering correctly on Outlook.', false, now() - interval '6 hours', NULL),
  ('Stella Lumen Internal', NULL, 'Service Request', 'critical', 'in_progress', 'Production database backup verification needed.', true, now() - interval '12 hours', NULL),
  ('Zinhle Marketing', '0823456789', 'Billing', 'medium', 'resolved', 'Refund processed for duplicate charge.', false, now() - interval '7 days', now() - interval '4 days'),
  ('Kwazi Logistics', '0317771010', 'Account', 'high', 'waiting_on_client', 'Need updated tax certificate before renewal.', false, now() - interval '3 days', NULL),
  ('Andile Retail', '0834567812', 'Complaint', 'medium', 'closed', 'Resolved package routing issue.', false, now() - interval '20 days', now() - interval '18 days'),
  ('Perseus Holdings', '0119876543', 'Service Request', 'low', 'new', 'Quotation for risk audit Q2 2026.', false, now() - interval '1 hour', NULL);

INSERT INTO public.actions (department, area, objective, responsibility, activity, risk_rating, status, due_date)
VALUES
  ('Operations', 'Client Services', 'Improve query SLA', 'Amahle', 'Implement 4-hour first response on critical queries', 'high', 'in_progress', current_date + 14),
  ('Finance', 'Billing', 'Reduce billing disputes', 'Lusanda', 'Roll out itemised invoice template', 'medium', 'in_progress', current_date + 21),
  ('ICT', 'Infrastructure', 'Improve uptime', 'Thabani', 'Migrate file shares to SharePoint Online', 'high', 'not_started', current_date + 30),
  ('HR', 'Training', 'Upskill staff', 'Nomsa', 'Q1 2026 training calendar finalised', 'low', 'complete', current_date - 5),
  ('Operations', 'Events', 'Deliver Richards Bay event', 'Sipho', 'Confirm vendor logistics & venue setup', 'critical', 'in_progress', current_date + 7),
  ('Marketing', 'Brand', 'Increase brand awareness', 'Zinhle', 'Launch monthly client newsletter', 'medium', 'on_hold', current_date + 45),
  ('Compliance', 'Risk', 'Annual risk review', 'Bongani', 'Update Perseus risk register', 'high', 'not_started', current_date + 60),
  ('ICT', 'Security', 'Reduce security incidents', 'Thabani', 'Enable MFA across all user accounts', 'critical', 'complete', current_date - 12);

INSERT INTO public.call_logs (call_datetime, caller_name, caller_number, message, looking_for, response_status, remarks)
VALUES
  (now() - interval '1 hour', 'Vukuzakhe', '0319086005', 'Looking for Amahle re: October invoice', 'Amahle', 'complete', 'Call returned within 1 hour'),
  (now() - interval '4 hours', 'Mr Naidoo', '0825556677', 'Wanted to discuss new contract', 'Sipho', 'pending', NULL),
  (now() - interval '8 hours', 'Lerato', '0119988776', 'Quote follow-up', 'Lusanda', 'in_progress', 'Quote being prepared'),
  (now() - interval '1 day', 'Khaya', '0731122334', 'Complaint about delivery', 'Manager', 'complete', 'Resolved on call'),
  (now() - interval '1 day 4 hours', 'Andile Retail', '0834567812', 'Statement query', 'Finance', 'complete', NULL),
  (now() - interval '2 days', 'Bongani', '0114567890', 'Email rendering issue', 'Thabani', 'complete', 'Ticket logged'),
  (now() - interval '2 days 6 hours', 'Mrs Pillay', '0828887766', 'Looking for Nomsa', 'Nomsa', 'no_response', 'Called back twice'),
  (now() - interval '3 days', 'Kwazi', '0317771010', 'Tax certificate request', 'Lusanda', 'complete', NULL),
  (now() - interval '3 days 5 hours', 'Zinhle', '0823456789', 'Refund follow-up', 'Finance', 'complete', NULL),
  (now() - interval '4 days', 'Anonymous', '0820001111', 'General enquiry', 'Reception', 'complete', NULL),
  (now() - interval '4 days 3 hours', 'Sipho Construction', '0739911223', 'Event materials urgent', 'Sipho', 'in_progress', 'Escalated'),
  (now() - interval '5 days', 'Mr Govender', '0312349087', 'Address update', 'Thabani', 'complete', NULL),
  (now() - interval '5 days 7 hours', 'Perseus Holdings', '0119876543', 'Risk audit quote', 'Bongani', 'pending', NULL),
  (now() - interval '6 days', 'Stella Internal', NULL, 'IT support', 'ICT', 'complete', NULL),
  (now() - interval '6 days 8 hours', 'Nomsa Consulting', '0825551122', 'Training enquiry', 'Nomsa', 'complete', NULL);

INSERT INTO public.performance_entries (employee_name, period, metric_name, target, actual)
VALUES
  ('Amahle', '2025-10', 'Queries Resolved', 30, 34),
  ('Amahle', '2025-10', 'Avg Response Time (hrs)', 4, 3),
  ('Lusanda', '2025-10', 'Quotes Issued', 25, 22),
  ('Lusanda', '2025-10', 'Invoices Processed', 100, 108),
  ('Thabani', '2025-10', 'Tickets Closed', 40, 38),
  ('Thabani', '2025-10', 'Uptime %', 99, 99),
  ('Sipho', '2025-10', 'Events Delivered', 4, 3),
  ('Nomsa', '2025-10', 'Trainings Run', 6, 7),
  ('Nomsa', '2025-10', 'Onboardings', 5, 5),
  ('Bongani', '2025-10', 'Risk Reviews', 10, 8);
