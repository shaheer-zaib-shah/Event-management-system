CREATE TABLE IF NOT EXISTS public.venues (
    id SERIAL PRIMARY KEY,
    name character varying(100),
    location character varying(255),
    capacity integer
);

CREATE TABLE IF NOT EXISTS public.users (
    id SERIAL PRIMARY KEY,
    name character varying(100),
    password_hash character varying(255),
    role character varying(20),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    email character varying(255) UNIQUE
);

CREATE TABLE IF NOT EXISTS public.events (
    id SERIAL PRIMARY KEY,
    title character varying(30),
    description character varying(100),
    start_time timestamp without time zone,
    end_time timestamp without time zone,
    registration_fee numeric(10,2),
    status character varying(10),
    venue_id integer,
    organizer_id integer
);

CREATE TABLE IF NOT EXISTS public.teams (
    id SERIAL PRIMARY KEY,
    team_name character varying(30),
    event_id integer NOT NULL,
    leader_id integer NOT NULL
);

CREATE TABLE IF NOT EXISTS public.registrations (
    id SERIAL PRIMARY KEY,
    type integer,
    registered_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    team_id integer NOT NULL,
    event_id integer NOT NULL,
    user_id integer NOT NULL
);

CREATE TABLE IF NOT EXISTS public.payments (
    id SERIAL PRIMARY KEY,
    amount numeric(10,2),
    status character varying(15),
    transaction_ref character varying(50),
    paid_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    registration_id integer NOT NULL
);

CREATE TABLE IF NOT EXISTS public.judges (
    id SERIAL PRIMARY KEY,
    event_id integer NOT NULL,
    user_id integer NOT NULL
);

CREATE TABLE IF NOT EXISTS public.scores (
    id SERIAL PRIMARY KEY,
    score integer,
    remarks character varying(100),
    scored_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    registration_id integer NOT NULL,
    judge_id integer NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sponsors (
    id SERIAL PRIMARY KEY,
    company_name character varying(255),
    amount integer,
    tier integer,
    event_id integer NOT NULL,
    user_id integer NOT NULL
);


-- ============================================
-- FOREIGN KEY CONSTRAINTS
-- ============================================

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_venue_fk FOREIGN KEY (venue_id) REFERENCES public.venues(id);

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_organizer_fk FOREIGN KEY (organizer_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_event_fk FOREIGN KEY (event_id) REFERENCES public.events(id);

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_leader_fk FOREIGN KEY (leader_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.registrations
    ADD CONSTRAINT registrations_team_fk FOREIGN KEY (team_id) REFERENCES public.teams(id);

ALTER TABLE ONLY public.registrations
    ADD CONSTRAINT registrations_event_fk FOREIGN KEY (event_id) REFERENCES public.events(id);

ALTER TABLE ONLY public.registrations
    ADD CONSTRAINT registrations_user_fk FOREIGN KEY (user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_registration_fk FOREIGN KEY (registration_id) REFERENCES public.registrations(id);

ALTER TABLE ONLY public.judges
    ADD CONSTRAINT judges_event_fk FOREIGN KEY (event_id) REFERENCES public.events(id);

ALTER TABLE ONLY public.judges
    ADD CONSTRAINT judges_user_fk FOREIGN KEY (user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.scores
    ADD CONSTRAINT scores_registration_fk FOREIGN KEY (registration_id) REFERENCES public.registrations(id);

ALTER TABLE ONLY public.scores
    ADD CONSTRAINT scores_judge_fk FOREIGN KEY (judge_id) REFERENCES public.judges(id);

ALTER TABLE ONLY public.sponsors
    ADD CONSTRAINT sponsors_event_fk FOREIGN KEY (event_id) REFERENCES public.events(id);

ALTER TABLE ONLY public.sponsors
    ADD CONSTRAINT sponsors_user_fk FOREIGN KEY (user_id) REFERENCES public.users(id);



INSERT INTO public.venues (id, name, location, capacity) VALUES
(1, 'Main Auditorium', 'Block A, Ground Floor', 500);

INSERT INTO public.users (id, name, email, password_hash, role, created_at) VALUES
(2, 'Musa Khan',    'musa@test.com',   '$2b$10$Cz8InuDHekZ1crHCX0n5guVCTEKp7jLHNH0c2hE5UE.Rn5R2S3m3e', 'participant', '2026-04-23 19:22:10'),
(3, 'Ahmed Raza',   'ahmed@test.com',  '$2b$10$SZBlZPD.7t0uchudArGXJugA9KV5W.wiMH1eefJEST45z/UQlvBRC', 'organizer',   '2026-04-24 01:11:46'),
(4, 'Super Admin',  'admin@test.com',  '$2b$10$kVxuj5QIH8XMRCp/h1F27uUdI1lKszqHJl9jiZYvNSJBKoVvRaBq2', 'admin',       '2026-04-24 01:25:17'),
(5, 'Donald Trump', 'trump@test.com',  '$2b$10$eJ9U.6gRPFErMmccIyurKeG.yawVKmkioHO2E.SZ9yxWG9SuD/z1m', 'participant', '2026-04-24 02:31:19'),
(6, 'Dr. Kamran',   'kamran@test.com', '$2b$10$FTN7ElOdixcNssh.VUp6iuuDPoDAQ6LghSwpupRKeVzvWNT/wcd4u', 'judge',       '2026-04-24 10:36:31');

INSERT INTO public.events (id, title, description, start_time, end_time, registration_fee, status, venue_id, organizer_id) VALUES
(2, 'NESCON Tech Expo 2025', 'Annual technology exhibition', '2025-06-01 04:00:00', '2025-06-01 12:00:00', 500.00, 'upcoming', 1, 3);

-- Sync sequences to avoid PK conflicts on new inserts
SELECT setval('public.venues_id_seq', (SELECT MAX(id) FROM public.venues));
SELECT setval('public.users_id_seq',  (SELECT MAX(id) FROM public.users));
SELECT setval('public.events_id_seq', (SELECT MAX(id) FROM public.events));
