insert into public.user_roles (user_id, role)
values ('6c09ede3-94c5-4c13-894e-82e5ac46837d', 'owner')
on conflict (user_id, role) do nothing;