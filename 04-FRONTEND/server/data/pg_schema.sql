--
-- PostgreSQL database dump
--

\restrict MZVrR2bfSigb6jbSb6nBUdVYJ9s8QY8S2lSsgY2OCblmkZKqOdhPjWBnAUSoVFB

-- Dumped from database version 16.15
-- Dumped by pg_dump version 16.15

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: lock_offline_sync_operation(text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.lock_offline_sync_operation(idempotency_key text) RETURNS boolean
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- Use advisory lock to prevent concurrent processing of the same offline sync
    PERFORM pg_advisory_xact_lock(hashtext('offline_sync_' || idempotency_key));
    RETURN TRUE;
EXCEPTION WHEN OTHERS THEN
    RETURN FALSE;
END;
$$;


ALTER FUNCTION public.lock_offline_sync_operation(idempotency_key text) OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: chat_conversations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.chat_conversations (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    user_id text NOT NULL,
    title text DEFAULT 'Focus Chat'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chat_conversations_title_ck CHECK ((title <> ''::text))
);


ALTER TABLE public.chat_conversations OWNER TO postgres;

--
-- Name: chat_messages; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.chat_messages (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    conversation_id text NOT NULL,
    user_id text NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chat_messages_content_ck CHECK ((content <> ''::text)),
    CONSTRAINT chat_messages_role_ck CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text, 'system'::text])))
);


ALTER TABLE public.chat_messages OWNER TO postgres;

--
-- Name: currency_transactions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.currency_transactions (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    user_id text NOT NULL,
    currency text NOT NULL,
    amount integer NOT NULL,
    balance_after integer NOT NULL,
    source text NOT NULL,
    reference_id text,
    idempotency_key text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT currency_transactions_amount_reasonable_ck CHECK ((((currency = 'xp'::text) AND ((amount >= '-1000'::integer) AND (amount <= 1000))) OR ((currency = 'cosmetics'::text) AND ((amount >= '-1000'::integer) AND (amount <= 1000))))),
    CONSTRAINT currency_transactions_balance_nonneg_ck CHECK ((balance_after >= 0)),
    CONSTRAINT currency_tx_balance_after_ck CHECK ((balance_after >= 0)),
    CONSTRAINT currency_tx_currency_ck CHECK ((currency = ANY (ARRAY['xp'::text, 'cosmetics'::text])))
);


ALTER TABLE public.currency_transactions OWNER TO postgres;

--
-- Name: domain_events; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.domain_events (
    id text NOT NULL,
    type text NOT NULL,
    aggregate_type text NOT NULL,
    aggregate_id text NOT NULL,
    user_id text NOT NULL,
    occurred_at timestamp with time zone NOT NULL,
    idempotency_key text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    schema_version integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT domain_events_aggregate_ck CHECK (((aggregate_type <> ''::text) AND (aggregate_id <> ''::text))),
    CONSTRAINT domain_events_type_ck CHECK ((type <> ''::text))
);


ALTER TABLE public.domain_events OWNER TO postgres;

--
-- Name: focus_integrity_events; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.focus_integrity_events (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    session_id text NOT NULL,
    user_id text NOT NULL,
    event_type text NOT NULL,
    confidence numeric(4,3) DEFAULT 1.000 NOT NULL,
    duration_seconds numeric(6,2) DEFAULT 0.00 NOT NULL,
    occurred_at timestamp with time zone NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT focus_integrity_events_confidence_ck CHECK (((confidence >= 0.000) AND (confidence <= 1.000))),
    CONSTRAINT focus_integrity_events_duration_ck CHECK ((duration_seconds >= 0.00)),
    CONSTRAINT focus_integrity_events_type_ck CHECK ((event_type = ANY (ARRAY['monitoring_started'::text, 'monitoring_stopped'::text, 'user_out_of_frame'::text, 'possible_phone'::text, 'possible_person'::text, 'possible_sleeping'::text, 'integrity_warning'::text, 'camera_temporarily_unavailable'::text, 'camera_restored'::text])))
);


ALTER TABLE public.focus_integrity_events OWNER TO postgres;

--
-- Name: focus_sessions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.focus_sessions (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    user_id text NOT NULL,
    task_id text NOT NULL,
    mode text DEFAULT 'pomodoro'::text NOT NULL,
    phase text DEFAULT 'focus'::text NOT NULL,
    status text DEFAULT 'running'::text NOT NULL,
    outcome text,
    failure_reason text,
    started_at timestamp with time zone NOT NULL,
    ended_at timestamp with time zone,
    last_active_at timestamp with time zone NOT NULL,
    paused_at timestamp with time zone,
    active_focus_seconds bigint DEFAULT 0 NOT NULL,
    paused_seconds bigint DEFAULT 0 NOT NULL,
    pause_count integer DEFAULT 0 NOT NULL,
    requested_focus_seconds integer NOT NULL,
    timer jsonb NOT NULL,
    policy jsonb NOT NULL,
    reward_eligible boolean DEFAULT false NOT NULL,
    server_authoritative boolean DEFAULT true NOT NULL,
    schema_version integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT focus_sessions_active_focus_limited_ck CHECK ((active_focus_seconds <= requested_focus_seconds)),
    CONSTRAINT focus_sessions_active_focus_seconds_ck CHECK ((active_focus_seconds >= 0)),
    CONSTRAINT focus_sessions_failure_reason_consistency_ck CHECK ((((failure_reason IS NULL) AND (status <> 'failed'::text)) OR ((failure_reason IS NOT NULL) AND (status = 'failed'::text)))),
    CONSTRAINT focus_sessions_outcome_consistency_ck CHECK ((((outcome IS NULL) AND (status = ANY (ARRAY['running'::text, 'paused'::text]))) OR ((outcome IS NOT NULL) AND (status = ANY (ARRAY['completed'::text, 'failed'::text]))))),
    CONSTRAINT focus_sessions_pause_count_ck CHECK ((pause_count >= 0)),
    CONSTRAINT focus_sessions_pause_count_reasonable_ck CHECK ((pause_count <= 10)),
    CONSTRAINT focus_sessions_paused_seconds_ck CHECK ((paused_seconds >= 0)),
    CONSTRAINT focus_sessions_policy_object_ck CHECK ((jsonb_typeof(policy) = 'object'::text)),
    CONSTRAINT focus_sessions_requested_focus_seconds_ck CHECK ((requested_focus_seconds > 0)),
    CONSTRAINT focus_sessions_reward_eligible_consistency_ck CHECK (((reward_eligible = false) OR ((reward_eligible = true) AND (status = 'completed'::text)))),
    CONSTRAINT focus_sessions_schema_version_ck CHECK ((schema_version > 0)),
    CONSTRAINT focus_sessions_status_ck CHECK ((status = ANY (ARRAY['running'::text, 'paused'::text, 'completed'::text, 'failed'::text]))),
    CONSTRAINT focus_sessions_timer_object_ck CHECK ((jsonb_typeof(timer) = 'object'::text))
);


ALTER TABLE public.focus_sessions OWNER TO postgres;

--
-- Name: monk_mode_configs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.monk_mode_configs (
    user_id text NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    blocked_domains text[] DEFAULT ARRAY[]::text[] NOT NULL,
    focus_session_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT monk_mode_domains_count_ck CHECK ((cardinality(blocked_domains) <= 100))
);


ALTER TABLE public.monk_mode_configs OWNER TO postgres;

--
-- Name: offline_sync_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.offline_sync_logs (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    user_id text NOT NULL,
    idempotency_key text NOT NULL,
    client_session_id text NOT NULL,
    status text DEFAULT 'processed'::text NOT NULL,
    response_payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT offline_sync_status_ck CHECK ((status = ANY (ARRAY['processed'::text, 'conflict'::text, 'rejected'::text]))),
    CONSTRAINT offline_sync_status_valid_ck CHECK ((status = ANY (ARRAY['processed'::text, 'conflict'::text, 'rejected'::text])))
);


ALTER TABLE public.offline_sync_logs OWNER TO postgres;

--
-- Name: purchases; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.purchases (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    user_id text NOT NULL,
    item_id text NOT NULL,
    cost integer NOT NULL,
    currency text NOT NULL,
    idempotency_key text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT purchases_cost_ck CHECK ((cost >= 0)),
    CONSTRAINT purchases_cost_nonneg_ck CHECK ((cost >= 0)),
    CONSTRAINT purchases_currency_ck CHECK ((currency = ANY (ARRAY['xp'::text, 'cosmetics'::text])))
);


ALTER TABLE public.purchases OWNER TO postgres;

--
-- Name: ranked_match_answers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ranked_match_answers (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    match_id text NOT NULL,
    user_id text NOT NULL,
    question_text text NOT NULL,
    answer_text text NOT NULL,
    answer_score integer DEFAULT 0 NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.ranked_match_answers OWNER TO postgres;

--
-- Name: ranked_match_notes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ranked_match_notes (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    match_id text NOT NULL,
    user_id text NOT NULL,
    notes text NOT NULL,
    uploaded_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.ranked_match_notes OWNER TO postgres;

--
-- Name: ranked_matches; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ranked_matches (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    player1_id text NOT NULL,
    player2_id text NOT NULL,
    status text DEFAULT 'waiting_for_player1_notes'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    started_at timestamp with time zone,
    preparation_started_at timestamp with time zone,
    preparation_ended_at timestamp with time zone,
    question_phase_started_at timestamp with time zone,
    question_phase_ended_at timestamp with time zone,
    completed_at timestamp with time zone,
    winner_id text,
    loser_id text,
    match_metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT ranked_matches_players_not_equal CHECK ((player1_id <> player2_id)),
    CONSTRAINT ranked_matches_status_ck CHECK ((status = ANY (ARRAY['waiting_for_player1_notes'::text, 'waiting_for_player2_notes'::text, 'in_preparation'::text, 'in_question_phase'::text, 'completed'::text]))),
    CONSTRAINT ranked_matches_winner_loser_not_equal CHECK (((winner_id IS NULL) OR (loser_id IS NULL) OR (winner_id <> loser_id)))
);


ALTER TABLE public.ranked_matches OWNER TO postgres;

--
-- Name: saplings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.saplings (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    focus_session_id text NOT NULL,
    user_id text NOT NULL,
    species_id text DEFAULT 'oak'::text NOT NULL,
    stage text DEFAULT 'sapling'::text NOT NULL,
    position_x numeric(10,4) DEFAULT 0 NOT NULL,
    position_y numeric(10,4) DEFAULT 0 NOT NULL,
    position_z numeric(10,4) DEFAULT 0 NOT NULL,
    rotation_y numeric(10,4) DEFAULT 0 NOT NULL,
    scale numeric(10,4) DEFAULT 1.0 NOT NULL,
    seed integer DEFAULT 1 NOT NULL,
    alive boolean DEFAULT true NOT NULL,
    focus_minutes integer DEFAULT 0 NOT NULL,
    planted_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    schema_version integer DEFAULT 1 NOT NULL,
    CONSTRAINT saplings_alive_consistency_ck CHECK ((((stage = 'mature'::text) AND (alive = true)) OR (stage <> 'mature'::text))),
    CONSTRAINT saplings_focus_minutes_nonneg_ck CHECK ((focus_minutes >= 0)),
    CONSTRAINT saplings_scale_positive_ck CHECK ((scale > (0)::numeric)),
    CONSTRAINT saplings_schema_version_ck CHECK ((schema_version > 0)),
    CONSTRAINT saplings_stage_ck CHECK ((stage = ANY (ARRAY['sapling'::text, 'bush'::text, 'shrub'::text, 'small'::text, 'mature'::text])))
);


ALTER TABLE public.saplings OWNER TO postgres;

--
-- Name: schema_migrations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.schema_migrations (
    id text NOT NULL,
    filename text NOT NULL,
    checksum text NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.schema_migrations OWNER TO postgres;

--
-- Name: sessions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.sessions (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    user_id text NOT NULL,
    token_hash text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone NOT NULL,
    idle_expires_at timestamp with time zone NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    CONSTRAINT sessions_expiration_ck CHECK (((expires_at > created_at) AND (idle_expires_at > created_at))),
    CONSTRAINT sessions_token_hash_ck CHECK ((token_hash ~ '^[0-9a-f]{64}$'::text))
);


ALTER TABLE public.sessions OWNER TO postgres;

--
-- Name: species_catalog; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.species_catalog (
    id text NOT NULL,
    name text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    cost integer DEFAULT 0 NOT NULL,
    currency text DEFAULT 'xp'::text NOT NULL,
    rarity text DEFAULT 'starter'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT species_catalog_cost_ck CHECK ((cost >= 0)),
    CONSTRAINT species_catalog_currency_ck CHECK ((currency = ANY (ARRAY['xp'::text, 'cosmetics'::text]))),
    CONSTRAINT species_catalog_rarity_ck CHECK ((rarity = ANY (ARRAY['starter'::text, 'rare'::text, 'legendary'::text])))
);


ALTER TABLE public.species_catalog OWNER TO postgres;

--
-- Name: tasks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.tasks (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    user_id text NOT NULL,
    title text NOT NULL,
    project_id text,
    parent_id text,
    labels text[] DEFAULT ARRAY[]::text[] NOT NULL,
    priority text DEFAULT 'medium'::text NOT NULL,
    due_at timestamp with time zone,
    timezone text DEFAULT 'UTC'::text NOT NULL,
    estimate_minutes integer,
    tracked_minutes numeric(12,2) DEFAULT 0 NOT NULL,
    notes text DEFAULT ''::text NOT NULL,
    recurrence_template_id text,
    order_key text DEFAULT 'a0'::text NOT NULL,
    status text DEFAULT 'inbox'::text NOT NULL,
    completed_at timestamp with time zone,
    archived_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    schema_version integer DEFAULT 1 NOT NULL,
    CONSTRAINT tasks_estimate_minutes_ck CHECK (((estimate_minutes IS NULL) OR (estimate_minutes > 0))),
    CONSTRAINT tasks_order_key_not_empty_ck CHECK ((order_key <> ''::text)),
    CONSTRAINT tasks_parent_not_self_ck CHECK (((parent_id IS NULL) OR (parent_id <> id))),
    CONSTRAINT tasks_priority_ck CHECK ((priority = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text]))),
    CONSTRAINT tasks_schema_version_ck CHECK ((schema_version > 0)),
    CONSTRAINT tasks_status_ck CHECK ((status = ANY (ARRAY['inbox'::text, 'planned'::text, 'in_progress'::text, 'completed'::text, 'archived'::text]))),
    CONSTRAINT tasks_timezone_not_empty_ck CHECK (((timezone = btrim(timezone)) AND (timezone <> ''::text))),
    CONSTRAINT tasks_title_not_empty_ck CHECK (((title = btrim(title)) AND (title <> ''::text))),
    CONSTRAINT tasks_tracked_minutes_ck CHECK ((tracked_minutes >= (0)::numeric))
);


ALTER TABLE public.tasks OWNER TO postgres;

--
-- Name: tree_progression_history; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.tree_progression_history (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    tree_id text NOT NULL,
    user_id text NOT NULL,
    from_stage text NOT NULL,
    to_stage text NOT NULL,
    reason text DEFAULT 'focus_completion'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT tree_progression_from_stage_ck CHECK ((from_stage = ANY (ARRAY['sapling'::text, 'bush'::text, 'shrub'::text, 'small'::text, 'mature'::text]))),
    CONSTRAINT tree_progression_to_stage_ck CHECK ((to_stage = ANY (ARRAY['sapling'::text, 'bush'::text, 'shrub'::text, 'small'::text, 'mature'::text])))
);


ALTER TABLE public.tree_progression_history OWNER TO postgres;

--
-- Name: user_balances; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_balances (
    user_id text NOT NULL,
    xp integer DEFAULT 250 NOT NULL,
    cosmetic_currency integer DEFAULT 0 NOT NULL,
    wither integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_balances_cosmetics_ck CHECK ((cosmetic_currency >= 0)),
    CONSTRAINT user_balances_cosmetics_reasonable_ck CHECK ((cosmetic_currency <= 100000)),
    CONSTRAINT user_balances_wither_ck CHECK (((wither >= 0) AND (wither <= 100))),
    CONSTRAINT user_balances_xp_ck CHECK ((xp >= 0)),
    CONSTRAINT user_balances_xp_reasonable_ck CHECK ((xp <= 1000000))
);


ALTER TABLE public.user_balances OWNER TO postgres;

--
-- Name: user_integrations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_integrations (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    user_id text NOT NULL,
    provider text NOT NULL,
    provider_account_id text NOT NULL,
    display_name text DEFAULT ''::text NOT NULL,
    access_token text NOT NULL,
    refresh_token text,
    scope text DEFAULT ''::text NOT NULL,
    expires_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_integrations_provider_ck CHECK ((provider = 'spotify'::text))
);


ALTER TABLE public.user_integrations OWNER TO postgres;

--
-- Name: user_unlocked_species; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_unlocked_species (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    user_id text NOT NULL,
    species_id text NOT NULL,
    unlocked_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.user_unlocked_species OWNER TO postgres;

--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    username text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT users_email_normalized_ck CHECK (((email = lower(email)) AND (email <> ''::text) AND (char_length(email) <= 254))),
    CONSTRAINT users_password_hash_not_empty_ck CHECK ((password_hash <> ''::text)),
    CONSTRAINT users_username_not_empty_ck CHECK (((username = btrim(username)) AND (username <> ''::text)))
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: chat_conversations chat_conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_conversations
    ADD CONSTRAINT chat_conversations_pkey PRIMARY KEY (id);


--
-- Name: chat_messages chat_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_pkey PRIMARY KEY (id);


--
-- Name: currency_transactions currency_transactions_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.currency_transactions
    ADD CONSTRAINT currency_transactions_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: currency_transactions currency_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.currency_transactions
    ADD CONSTRAINT currency_transactions_pkey PRIMARY KEY (id);


--
-- Name: domain_events domain_events_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.domain_events
    ADD CONSTRAINT domain_events_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: domain_events domain_events_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.domain_events
    ADD CONSTRAINT domain_events_pkey PRIMARY KEY (id);


--
-- Name: focus_integrity_events focus_integrity_events_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.focus_integrity_events
    ADD CONSTRAINT focus_integrity_events_pkey PRIMARY KEY (id);


--
-- Name: focus_sessions focus_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.focus_sessions
    ADD CONSTRAINT focus_sessions_pkey PRIMARY KEY (id);


--
-- Name: monk_mode_configs monk_mode_configs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.monk_mode_configs
    ADD CONSTRAINT monk_mode_configs_pkey PRIMARY KEY (user_id);


--
-- Name: offline_sync_logs offline_sync_logs_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.offline_sync_logs
    ADD CONSTRAINT offline_sync_logs_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: offline_sync_logs offline_sync_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.offline_sync_logs
    ADD CONSTRAINT offline_sync_logs_pkey PRIMARY KEY (id);


--
-- Name: purchases purchases_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: purchases purchases_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_pkey PRIMARY KEY (id);


--
-- Name: ranked_match_answers ranked_match_answers_match_user_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_match_answers
    ADD CONSTRAINT ranked_match_answers_match_user_unique UNIQUE (match_id, user_id);


--
-- Name: ranked_match_answers ranked_match_answers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_match_answers
    ADD CONSTRAINT ranked_match_answers_pkey PRIMARY KEY (id);


--
-- Name: ranked_match_notes ranked_match_notes_match_user_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_match_notes
    ADD CONSTRAINT ranked_match_notes_match_user_unique UNIQUE (match_id, user_id);


--
-- Name: ranked_match_notes ranked_match_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_match_notes
    ADD CONSTRAINT ranked_match_notes_pkey PRIMARY KEY (id);


--
-- Name: ranked_matches ranked_matches_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_matches
    ADD CONSTRAINT ranked_matches_pkey PRIMARY KEY (id);


--
-- Name: saplings saplings_focus_session_id_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.saplings
    ADD CONSTRAINT saplings_focus_session_id_unique UNIQUE (focus_session_id);


--
-- Name: saplings saplings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.saplings
    ADD CONSTRAINT saplings_pkey PRIMARY KEY (id);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: species_catalog species_catalog_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.species_catalog
    ADD CONSTRAINT species_catalog_pkey PRIMARY KEY (id);


--
-- Name: tasks tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);


--
-- Name: tree_progression_history tree_progression_history_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tree_progression_history
    ADD CONSTRAINT tree_progression_history_pkey PRIMARY KEY (id);


--
-- Name: user_balances user_balances_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_balances
    ADD CONSTRAINT user_balances_pkey PRIMARY KEY (user_id);


--
-- Name: user_integrations user_integrations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_integrations
    ADD CONSTRAINT user_integrations_pkey PRIMARY KEY (id);


--
-- Name: user_integrations user_integrations_user_provider_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_integrations
    ADD CONSTRAINT user_integrations_user_provider_unique UNIQUE (user_id, provider);


--
-- Name: user_unlocked_species user_unlocked_species_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_unlocked_species
    ADD CONSTRAINT user_unlocked_species_pkey PRIMARY KEY (id);


--
-- Name: user_unlocked_species user_unlocked_species_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_unlocked_species
    ADD CONSTRAINT user_unlocked_species_unique UNIQUE (user_id, species_id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: chat_conversations_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX chat_conversations_user_idx ON public.chat_conversations USING btree (user_id, updated_at DESC);


--
-- Name: chat_messages_conversation_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX chat_messages_conversation_created_idx ON public.chat_messages USING btree (conversation_id, created_at);


--
-- Name: chat_messages_conversation_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX chat_messages_conversation_idx ON public.chat_messages USING btree (conversation_id, created_at);


--
-- Name: chat_messages_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX chat_messages_user_idx ON public.chat_messages USING btree (user_id);


--
-- Name: currency_tx_reference_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX currency_tx_reference_idx ON public.currency_transactions USING btree (reference_id);


--
-- Name: currency_tx_user_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX currency_tx_user_created_idx ON public.currency_transactions USING btree (user_id, created_at DESC);


--
-- Name: domain_events_aggregate_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX domain_events_aggregate_idx ON public.domain_events USING btree (aggregate_type, aggregate_id);


--
-- Name: domain_events_type_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX domain_events_type_idx ON public.domain_events USING btree (type);


--
-- Name: domain_events_user_occurred_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX domain_events_user_occurred_idx ON public.domain_events USING btree (user_id, occurred_at DESC);


--
-- Name: focus_integrity_events_session_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX focus_integrity_events_session_idx ON public.focus_integrity_events USING btree (session_id, occurred_at);


--
-- Name: focus_integrity_events_session_occurred_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX focus_integrity_events_session_occurred_idx ON public.focus_integrity_events USING btree (session_id, occurred_at);


--
-- Name: focus_integrity_events_type_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX focus_integrity_events_type_idx ON public.focus_integrity_events USING btree (event_type);


--
-- Name: focus_integrity_events_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX focus_integrity_events_user_idx ON public.focus_integrity_events USING btree (user_id, occurred_at DESC);


--
-- Name: focus_integrity_events_user_occurred_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX focus_integrity_events_user_occurred_idx ON public.focus_integrity_events USING btree (user_id, occurred_at DESC);


--
-- Name: focus_sessions_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX focus_sessions_active_idx ON public.focus_sessions USING btree (user_id, started_at) WHERE (status = ANY (ARRAY['running'::text, 'paused'::text]));


--
-- Name: focus_sessions_task_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX focus_sessions_task_id_idx ON public.focus_sessions USING btree (task_id);


--
-- Name: focus_sessions_user_started_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX focus_sessions_user_started_at_idx ON public.focus_sessions USING btree (user_id, started_at DESC);


--
-- Name: focus_sessions_user_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX focus_sessions_user_status_idx ON public.focus_sessions USING btree (user_id, status);


--
-- Name: focus_sessions_user_status_started_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX focus_sessions_user_status_started_idx ON public.focus_sessions USING btree (user_id, status, started_at DESC);


--
-- Name: monk_mode_focus_session_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX monk_mode_focus_session_idx ON public.monk_mode_configs USING btree (focus_session_id) WHERE (focus_session_id IS NOT NULL);


--
-- Name: offline_sync_user_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX offline_sync_user_created_idx ON public.offline_sync_logs USING btree (user_id, created_at DESC);


--
-- Name: offline_sync_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX offline_sync_user_idx ON public.offline_sync_logs USING btree (user_id);


--
-- Name: purchases_user_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX purchases_user_created_idx ON public.purchases USING btree (user_id, created_at DESC);


--
-- Name: ranked_match_answers_match_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_match_answers_match_id_idx ON public.ranked_match_answers USING btree (match_id);


--
-- Name: ranked_match_answers_submitted_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_match_answers_submitted_at_idx ON public.ranked_match_answers USING btree (submitted_at DESC);


--
-- Name: ranked_match_answers_user_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_match_answers_user_id_idx ON public.ranked_match_answers USING btree (user_id);


--
-- Name: ranked_match_notes_match_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_match_notes_match_id_idx ON public.ranked_match_notes USING btree (match_id);


--
-- Name: ranked_match_notes_uploaded_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_match_notes_uploaded_at_idx ON public.ranked_match_notes USING btree (uploaded_at DESC);


--
-- Name: ranked_match_notes_user_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_match_notes_user_id_idx ON public.ranked_match_notes USING btree (user_id);


--
-- Name: ranked_matches_created_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_matches_created_at_idx ON public.ranked_matches USING btree (created_at DESC);


--
-- Name: ranked_matches_loser_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_matches_loser_id_idx ON public.ranked_matches USING btree (loser_id);


--
-- Name: ranked_matches_player1_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_matches_player1_id_idx ON public.ranked_matches USING btree (player1_id);


--
-- Name: ranked_matches_player2_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_matches_player2_id_idx ON public.ranked_matches USING btree (player2_id);


--
-- Name: ranked_matches_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_matches_status_idx ON public.ranked_matches USING btree (status);


--
-- Name: ranked_matches_winner_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ranked_matches_winner_id_idx ON public.ranked_matches USING btree (winner_id);


--
-- Name: saplings_species_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX saplings_species_idx ON public.saplings USING btree (species_id);


--
-- Name: saplings_species_stage_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX saplings_species_stage_idx ON public.saplings USING btree (species_id, stage);


--
-- Name: saplings_stage_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX saplings_stage_idx ON public.saplings USING btree (stage);


--
-- Name: saplings_user_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX saplings_user_id_idx ON public.saplings USING btree (user_id);


--
-- Name: saplings_user_planted_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX saplings_user_planted_idx ON public.saplings USING btree (user_id, planted_at DESC);


--
-- Name: sessions_active_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX sessions_active_user_idx ON public.sessions USING btree (user_id) WHERE (revoked_at IS NULL);


--
-- Name: sessions_expires_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX sessions_expires_at_idx ON public.sessions USING btree (expires_at);


--
-- Name: sessions_idle_expires_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX sessions_idle_expires_at_idx ON public.sessions USING btree (idle_expires_at);


--
-- Name: sessions_token_hash_unique_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX sessions_token_hash_unique_idx ON public.sessions USING btree (token_hash);


--
-- Name: sessions_user_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX sessions_user_id_idx ON public.sessions USING btree (user_id);


--
-- Name: tasks_parent_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tasks_parent_id_idx ON public.tasks USING btree (parent_id);


--
-- Name: tasks_user_due_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tasks_user_due_at_idx ON public.tasks USING btree (user_id, due_at);


--
-- Name: tasks_user_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tasks_user_status_idx ON public.tasks USING btree (user_id, status);


--
-- Name: tasks_user_updated_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tasks_user_updated_at_idx ON public.tasks USING btree (user_id, updated_at DESC);


--
-- Name: tree_progression_tree_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tree_progression_tree_created_idx ON public.tree_progression_history USING btree (tree_id, created_at DESC);


--
-- Name: tree_progression_tree_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tree_progression_tree_id_idx ON public.tree_progression_history USING btree (tree_id);


--
-- Name: tree_progression_user_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tree_progression_user_created_idx ON public.tree_progression_history USING btree (user_id, created_at DESC);


--
-- Name: user_balances_xp_desc_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX user_balances_xp_desc_idx ON public.user_balances USING btree (xp DESC);


--
-- Name: user_balances_xp_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX user_balances_xp_idx ON public.user_balances USING btree (xp DESC);


--
-- Name: user_integrations_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX user_integrations_user_idx ON public.user_integrations USING btree (user_id);


--
-- Name: user_unlocked_species_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX user_unlocked_species_user_idx ON public.user_unlocked_species USING btree (user_id);


--
-- Name: users_created_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX users_created_at_idx ON public.users USING btree (created_at DESC);


--
-- Name: users_email_unique_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX users_email_unique_idx ON public.users USING btree (email);


--
-- Name: chat_conversations chat_conversations_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_conversations
    ADD CONSTRAINT chat_conversations_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: chat_messages chat_messages_conversation_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_conversation_id_fk FOREIGN KEY (conversation_id) REFERENCES public.chat_conversations(id) ON DELETE CASCADE;


--
-- Name: chat_messages chat_messages_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: currency_transactions currency_tx_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.currency_transactions
    ADD CONSTRAINT currency_tx_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: domain_events domain_events_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.domain_events
    ADD CONSTRAINT domain_events_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: focus_integrity_events focus_integrity_events_session_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.focus_integrity_events
    ADD CONSTRAINT focus_integrity_events_session_id_fk FOREIGN KEY (session_id) REFERENCES public.focus_sessions(id) ON DELETE CASCADE;


--
-- Name: focus_integrity_events focus_integrity_events_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.focus_integrity_events
    ADD CONSTRAINT focus_integrity_events_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: focus_sessions focus_sessions_task_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.focus_sessions
    ADD CONSTRAINT focus_sessions_task_id_fk FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE RESTRICT;


--
-- Name: focus_sessions focus_sessions_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.focus_sessions
    ADD CONSTRAINT focus_sessions_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: monk_mode_configs monk_mode_focus_session_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.monk_mode_configs
    ADD CONSTRAINT monk_mode_focus_session_fk FOREIGN KEY (focus_session_id) REFERENCES public.focus_sessions(id) ON DELETE SET NULL;


--
-- Name: monk_mode_configs monk_mode_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.monk_mode_configs
    ADD CONSTRAINT monk_mode_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: offline_sync_logs offline_sync_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.offline_sync_logs
    ADD CONSTRAINT offline_sync_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: purchases purchases_item_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_item_id_fk FOREIGN KEY (item_id) REFERENCES public.species_catalog(id) ON DELETE CASCADE;


--
-- Name: purchases purchases_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: ranked_match_answers ranked_match_answers_match_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_match_answers
    ADD CONSTRAINT ranked_match_answers_match_id_fk FOREIGN KEY (match_id) REFERENCES public.ranked_matches(id) ON DELETE CASCADE;


--
-- Name: ranked_match_answers ranked_match_answers_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_match_answers
    ADD CONSTRAINT ranked_match_answers_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: ranked_match_notes ranked_match_notes_match_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_match_notes
    ADD CONSTRAINT ranked_match_notes_match_id_fk FOREIGN KEY (match_id) REFERENCES public.ranked_matches(id) ON DELETE CASCADE;


--
-- Name: ranked_match_notes ranked_match_notes_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_match_notes
    ADD CONSTRAINT ranked_match_notes_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: ranked_matches ranked_matches_loser_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_matches
    ADD CONSTRAINT ranked_matches_loser_id_fk FOREIGN KEY (loser_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: ranked_matches ranked_matches_player1_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_matches
    ADD CONSTRAINT ranked_matches_player1_id_fk FOREIGN KEY (player1_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: ranked_matches ranked_matches_player2_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_matches
    ADD CONSTRAINT ranked_matches_player2_id_fk FOREIGN KEY (player2_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: ranked_matches ranked_matches_winner_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ranked_matches
    ADD CONSTRAINT ranked_matches_winner_id_fk FOREIGN KEY (winner_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: saplings saplings_focus_session_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.saplings
    ADD CONSTRAINT saplings_focus_session_id_fk FOREIGN KEY (focus_session_id) REFERENCES public.focus_sessions(id) ON DELETE CASCADE;


--
-- Name: saplings saplings_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.saplings
    ADD CONSTRAINT saplings_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: sessions sessions_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: tasks tasks_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_parent_id_fk FOREIGN KEY (parent_id) REFERENCES public.tasks(id) ON DELETE SET NULL;


--
-- Name: tasks tasks_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: tree_progression_history tree_progression_tree_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tree_progression_history
    ADD CONSTRAINT tree_progression_tree_id_fk FOREIGN KEY (tree_id) REFERENCES public.saplings(id) ON DELETE CASCADE;


--
-- Name: tree_progression_history tree_progression_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tree_progression_history
    ADD CONSTRAINT tree_progression_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_balances user_balances_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_balances
    ADD CONSTRAINT user_balances_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_integrations user_integrations_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_integrations
    ADD CONSTRAINT user_integrations_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_unlocked_species user_unlocked_species_species_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_unlocked_species
    ADD CONSTRAINT user_unlocked_species_species_id_fk FOREIGN KEY (species_id) REFERENCES public.species_catalog(id) ON DELETE CASCADE;


--
-- Name: user_unlocked_species user_unlocked_species_user_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_unlocked_species
    ADD CONSTRAINT user_unlocked_species_user_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: chat_conversations; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;

--
-- Name: chat_conversations chat_conversations_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY chat_conversations_user_own ON public.chat_conversations USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: chat_messages; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: chat_messages chat_messages_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY chat_messages_user_own ON public.chat_messages USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: currency_transactions; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.currency_transactions ENABLE ROW LEVEL SECURITY;

--
-- Name: currency_transactions currency_transactions_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY currency_transactions_user_own ON public.currency_transactions USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: domain_events; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.domain_events ENABLE ROW LEVEL SECURITY;

--
-- Name: domain_events domain_events_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY domain_events_user_own ON public.domain_events USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: focus_integrity_events; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.focus_integrity_events ENABLE ROW LEVEL SECURITY;

--
-- Name: focus_integrity_events focus_integrity_events_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY focus_integrity_events_user_own ON public.focus_integrity_events USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: focus_sessions; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: focus_sessions focus_sessions_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY focus_sessions_user_own ON public.focus_sessions USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: monk_mode_configs; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.monk_mode_configs ENABLE ROW LEVEL SECURITY;

--
-- Name: monk_mode_configs monk_mode_configs_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY monk_mode_configs_user_own ON public.monk_mode_configs USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: offline_sync_logs; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.offline_sync_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: offline_sync_logs offline_sync_logs_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY offline_sync_logs_user_own ON public.offline_sync_logs USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: purchases; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;

--
-- Name: purchases purchases_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY purchases_user_own ON public.purchases USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: ranked_match_answers; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.ranked_match_answers ENABLE ROW LEVEL SECURITY;

--
-- Name: ranked_match_answers ranked_match_answers_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY ranked_match_answers_user_own ON public.ranked_match_answers USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: ranked_match_notes; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.ranked_match_notes ENABLE ROW LEVEL SECURITY;

--
-- Name: ranked_match_notes ranked_match_notes_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY ranked_match_notes_user_own ON public.ranked_match_notes USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: ranked_matches; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.ranked_matches ENABLE ROW LEVEL SECURITY;

--
-- Name: ranked_matches ranked_matches_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY ranked_matches_user_own ON public.ranked_matches USING (((player1_id = current_setting('app.user_id'::text)) OR (player2_id = current_setting('app.user_id'::text))));


--
-- Name: saplings; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.saplings ENABLE ROW LEVEL SECURITY;

--
-- Name: saplings saplings_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY saplings_user_own ON public.saplings USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: sessions; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: sessions sessions_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY sessions_user_own ON public.sessions USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: tasks; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

--
-- Name: tasks tasks_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY tasks_user_own ON public.tasks USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: tree_progression_history; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.tree_progression_history ENABLE ROW LEVEL SECURITY;

--
-- Name: tree_progression_history tree_progression_history_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY tree_progression_history_user_own ON public.tree_progression_history USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: user_balances; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.user_balances ENABLE ROW LEVEL SECURITY;

--
-- Name: user_balances user_balances_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY user_balances_user_own ON public.user_balances USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: user_integrations; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.user_integrations ENABLE ROW LEVEL SECURITY;

--
-- Name: user_integrations user_integrations_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY user_integrations_user_own ON public.user_integrations USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: user_unlocked_species; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.user_unlocked_species ENABLE ROW LEVEL SECURITY;

--
-- Name: user_unlocked_species user_unlocked_species_user_own; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY user_unlocked_species_user_own ON public.user_unlocked_species USING ((user_id = current_setting('app.user_id'::text)));


--
-- Name: users; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

--
-- Name: users users_admin_only; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY users_admin_only ON public.users USING ((current_setting('app.admin_role'::text) = 'true'::text));


--
-- PostgreSQL database dump complete
--

\unrestrict MZVrR2bfSigb6jbSb6nBUdVYJ9s8QY8S2lSsgY2OCblmkZKqOdhPjWBnAUSoVFB

